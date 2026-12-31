package service

import (
	"backend/internal/model"
	"backend/pkg/log"
	"bufio"
	"context"
	"encoding/base64"
	"errors"
	"net"
	"net/smtp"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"go.uber.org/zap"
)

// 模拟本地 SMTP 服务端，用于验证认证协商与邮件投递流程
func startMockSMTPServer(t *testing.T, authCaps string, rejectPlain bool, expectUser string, expectPass string) (string, <-chan string) {
	t.Helper()
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	require.NoError(t, err)
	t.Cleanup(func() {
		_ = listener.Close()
	})

	usedAuthCh := make(chan string, 1)
	go func() {
		conn, acceptErr := listener.Accept()
		if acceptErr != nil {
			return
		}
		defer conn.Close()

		reader := bufio.NewReader(conn)
		writer := bufio.NewWriter(conn)
		writeLine := func(line string) {
			_, _ = writer.WriteString(line + "\r\n")
			_ = writer.Flush()
		}

		writeLine("220 mock-smtp ready")
		for {
			line, readErr := reader.ReadString('\n')
			if readErr != nil {
				return
			}
			cmd := strings.TrimRight(line, "\r\n")
			upper := strings.ToUpper(cmd)

			switch {
			case strings.HasPrefix(upper, "EHLO "):
				writeLine("250-mock-smtp")
				writeLine("250-AUTH " + authCaps)
				writeLine("250 8BITMIME")
			case strings.HasPrefix(upper, "AUTH LOGIN"):
				usedAuthCh <- "LOGIN"
				writeLine("334 " + base64.StdEncoding.EncodeToString([]byte("username:")))
				userB64, err := reader.ReadString('\n')
				if err != nil {
					return
				}
				userRaw, _ := base64.StdEncoding.DecodeString(strings.TrimSpace(userB64))
				writeLine("334 " + base64.StdEncoding.EncodeToString([]byte("Password:")))
				passB64, err := reader.ReadString('\n')
				if err != nil {
					return
				}
				passRaw, _ := base64.StdEncoding.DecodeString(strings.TrimSpace(passB64))
				if string(userRaw) == expectUser && string(passRaw) == expectPass {
					writeLine("235 Authentication successful")
				} else {
					writeLine("535 Error: authentication failed")
				}
			case strings.HasPrefix(upper, "AUTH PLAIN"):
				usedAuthCh <- "PLAIN"
				if rejectPlain {
					writeLine("535 Error: authentication failed")
					continue
				}
				parts := strings.SplitN(cmd, " ", 3)
				if len(parts) != 3 {
					writeLine("535 Error: authentication failed")
					continue
				}
				decoded, _ := base64.StdEncoding.DecodeString(strings.TrimSpace(parts[2]))
				if string(decoded) == "\x00"+expectUser+"\x00"+expectPass {
					writeLine("235 Authentication successful")
				} else {
					writeLine("535 Error: authentication failed")
				}
			case strings.HasPrefix(upper, "MAIL FROM:"):
				writeLine("250 OK")
			case strings.HasPrefix(upper, "RCPT TO:"):
				writeLine("250 OK")
			case upper == "DATA":
				writeLine("354 End data with <CR><LF>.<CR><LF>")
				for {
					dataLine, err := reader.ReadString('\n')
					if err != nil {
						return
					}
					if strings.TrimRight(dataLine, "\r\n") == "." {
						break
					}
				}
				writeLine("250 OK")
			case upper == "QUIT":
				writeLine("221 Bye")
				return
			default:
				writeLine("250 OK")
			}
		}
	}()

	return listener.Addr().String(), usedAuthCh
}

func TestLoginAuthValidation(t *testing.T) {
	auth := newLoginAuth("user@163.com", "secret-code", "smtp.163.com")

	_, _, err := auth.Start(&smtp.ServerInfo{Name: "smtp.163.com", TLS: false})
	require.Error(t, err)

	_, _, err = auth.Start(&smtp.ServerInfo{Name: "other.163.com", TLS: true})
	require.Error(t, err)

	mech, initial, err := auth.Start(&smtp.ServerInfo{Name: "smtp.163.com", TLS: true})
	require.NoError(t, err)
	assert.Equal(t, "LOGIN", mech)
	assert.Nil(t, initial)

	userResp, err := auth.Next([]byte("username:"), true)
	require.NoError(t, err)
	assert.Equal(t, []byte("user@163.com"), userResp)

	passResp, err := auth.Next([]byte("Password:"), true)
	require.NoError(t, err)
	assert.Equal(t, []byte("secret-code"), passResp)

	doneResp, err := auth.Next([]byte("Authentication successful"), false)
	require.NoError(t, err)
	assert.Nil(t, doneResp)
}

func TestDeliverSMTPMessagePrefersLoginWhenSupported(t *testing.T) {
	addr, usedAuthCh := startMockSMTPServer(t, "LOGIN PLAIN XOAUTH2", true, "user@163.com", "auth-code-123")
	conn, err := net.DialTimeout("tcp4", addr, 2*time.Second)
	require.NoError(t, err)
	defer conn.Close()

	client, err := smtp.NewClient(conn, "127.0.0.1")
	require.NoError(t, err)
	defer client.Quit()

	cfg := smtpConfig{
		host:      "127.0.0.1",
		username:  "user@163.com",
		password:  "auth-code-123",
		fromEmail: "user@163.com",
	}
	msg := buildMailMessage("测试发件人", cfg.fromEmail, "to@example.com", "补卡测试", MailContentTypeText, "测试正文")
	authMethod, err := deliverSMTPMessage(client, cfg, "to@example.com", msg)
	require.NoError(t, err)
	assert.Equal(t, "LOGIN", authMethod)
	assert.Equal(t, "LOGIN", <-usedAuthCh)
}

func TestDeliverSMTPMessageFallbacksToPlain(t *testing.T) {
	addr, usedAuthCh := startMockSMTPServer(t, "PLAIN", false, "user@163.com", "auth-code-123")
	conn, err := net.DialTimeout("tcp4", addr, 2*time.Second)
	require.NoError(t, err)
	defer conn.Close()

	client, err := smtp.NewClient(conn, "127.0.0.1")
	require.NoError(t, err)
	defer client.Quit()

	cfg := smtpConfig{
		host:      "127.0.0.1",
		username:  "user@163.com",
		password:  "auth-code-123",
		fromEmail: "user@163.com",
	}
	msg := buildMailMessage("测试发件人", cfg.fromEmail, "to@example.com", "补卡测试", MailContentTypeText, "测试正文")
	authMethod, err := deliverSMTPMessage(client, cfg, "to@example.com", msg)
	require.NoError(t, err)
	assert.Equal(t, "PLAIN", authMethod)
	assert.Equal(t, "PLAIN", <-usedAuthCh)
}

func TestSendSMTPWithRetrySucceedsOnSecondAttempt(t *testing.T) {
	originDelays := mailRetryDelays
	mailRetryDelays = []time.Duration{5 * time.Millisecond, 10 * time.Millisecond}
	t.Cleanup(func() {
		mailRetryDelays = originDelays
	})

	callCount := 0
	svc := &mailService{
		Service: &Service{
			logger: &log.Logger{Logger: zap.NewNop()},
		},
		sendFunc: func(job *model.MailJob, cfg smtpConfig) (smtpSendResult, error) {
			callCount++
			if callCount == 1 {
				return smtpSendResult{remoteAddr: "111.124.203.45:465", authMethod: "LOGIN"}, errors.New("535 Error: authentication failed")
			}
			return smtpSendResult{remoteAddr: "111.124.203.55:465", authMethod: "LOGIN"}, nil
		},
	}

	result, err := svc.sendSMTPWithRetry(context.Background(), &model.MailJob{ID: "mail_test_1"}, smtpConfig{})
	require.NoError(t, err)
	assert.Equal(t, 2, callCount)
	assert.Equal(t, 2, result.attempts)
	assert.Equal(t, "111.124.203.55:465", result.remoteAddr)
	assert.Equal(t, "LOGIN", result.authMethod)
}

func TestSendSMTPWithRetryStopsWhenContextCanceled(t *testing.T) {
	originDelays := mailRetryDelays
	mailRetryDelays = []time.Duration{2 * time.Second, 2 * time.Second}
	t.Cleanup(func() {
		mailRetryDelays = originDelays
	})

	ctx, cancel := context.WithCancel(context.Background())
	callCount := 0
	svc := &mailService{
		Service: &Service{
			logger: &log.Logger{Logger: zap.NewNop()},
		},
		sendFunc: func(job *model.MailJob, cfg smtpConfig) (smtpSendResult, error) {
			callCount++
			cancel()
			return smtpSendResult{remoteAddr: "111.124.203.45:465", authMethod: "LOGIN"}, errors.New("535 Error: authentication failed")
		},
	}

	start := time.Now()
	result, err := svc.sendSMTPWithRetry(ctx, &model.MailJob{ID: "mail_test_2"}, smtpConfig{})
	require.Error(t, err)
	assert.Equal(t, 1, callCount)
	assert.Equal(t, 1, result.attempts)
	assert.Less(t, time.Since(start), 500*time.Millisecond)
}
