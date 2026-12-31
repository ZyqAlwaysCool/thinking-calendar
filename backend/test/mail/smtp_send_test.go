package mail_test

import (
	"backend/pkg/config"
	"crypto/tls"
	"errors"
	"fmt"
	"mime"
	"net"
	"net/smtp"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestSendSMTPReal(t *testing.T) {
	if os.Getenv("MAIL_SEND_TEST") != "1" {
		t.SkipNow()
	}
	envPath := os.Getenv("MAIL_ENV_FILE")
	if envPath == "" {
		wd, err := os.Getwd()
		if err != nil {
			t.Fatalf("%v", err)
		}
		envPath = filepath.Clean(filepath.Join(wd, "..", "..", ".env"))
	}
	if err := config.LoadDotEnv(envPath); err != nil {
		t.Fatalf("%v", err)
	}
	cfg, err := config.LoadMailSMTPConfigFromEnv()
	if err != nil {
		t.Fatalf("%v", err)
	}
	to := os.Getenv("MAIL_TEST_TO")
	if to == "" {
		to = "yqzhang1122@gmail.com"
	}
	subject := "补卡系统邮件发送测试"
	body := "补卡系统邮件发送测试"
	message := buildMailMessage(cfg.FromName, cfg.FromEmail, to, subject, body)
	addr := fmt.Sprintf("%s:%d", cfg.Host, cfg.Port)

	if cfg.TLSMode == "starttls" {
		if err := sendWithStartTLS(addr, cfg, to, message); err != nil {
			t.Fatalf("%v", err)
		}
		return
	}
	if err := sendWithSSL(addr, cfg, to, message); err != nil {
		t.Fatalf("%v", err)
	}
}

func buildMailMessage(fromName string, fromEmail string, to string, subject string, body string) []byte {
	encodedSubject := mime.QEncoding.Encode("utf-8", subject)
	from := fromEmail
	if strings.TrimSpace(fromName) != "" {
		from = fmt.Sprintf("%s <%s>", mime.QEncoding.Encode("utf-8", fromName), fromEmail)
	}
	headers := []string{
		fmt.Sprintf("From: %s", from),
		fmt.Sprintf("To: %s", to),
		fmt.Sprintf("Subject: %s", encodedSubject),
		"MIME-Version: 1.0",
		"Content-Type: text/plain; charset=UTF-8",
		"",
	}
	return []byte(strings.Join(headers, "\r\n") + body)
}

func sendWithSSL(addr string, cfg config.MailSMTPConfig, to string, message []byte) error {
	dialer := &net.Dialer{Timeout: cfg.Timeout}
	conn, err := tls.DialWithDialer(dialer, "tcp4", addr, &tls.Config{ServerName: cfg.Host})
	if err != nil {
		return err
	}
	defer conn.Close()

	if err := conn.SetDeadline(time.Now().Add(cfg.Timeout)); err != nil {
		return err
	}
	client, err := smtp.NewClient(conn, cfg.Host)
	if err != nil {
		return err
	}
	defer client.Quit()

	return deliverTestMail(client, cfg, to, message)
}

func sendWithStartTLS(addr string, cfg config.MailSMTPConfig, to string, message []byte) error {
	conn, err := net.DialTimeout("tcp4", addr, cfg.Timeout)
	if err != nil {
		return err
	}
	defer conn.Close()

	if err := conn.SetDeadline(time.Now().Add(cfg.Timeout)); err != nil {
		return err
	}
	client, err := smtp.NewClient(conn, cfg.Host)
	if err != nil {
		return err
	}
	defer client.Quit()

	if err := client.StartTLS(&tls.Config{ServerName: cfg.Host}); err != nil {
		return err
	}
	return deliverTestMail(client, cfg, to, message)
}

func deliverTestMail(client *smtp.Client, cfg config.MailSMTPConfig, to string, message []byte) error {
	auth := selectTestAuth(client, cfg)
	if err := client.Auth(auth); err != nil {
		return err
	}
	if err := client.Mail(cfg.FromEmail); err != nil {
		return err
	}
	if err := client.Rcpt(to); err != nil {
		return err
	}
	writer, err := client.Data()
	if err != nil {
		return err
	}
	if _, err := writer.Write(message); err != nil {
		_ = writer.Close()
		return err
	}
	return writer.Close()
}

func selectTestAuth(client *smtp.Client, cfg config.MailSMTPConfig) smtp.Auth {
	hasLogin := false
	hasPlain := false
	if ok, param := client.Extension("AUTH"); ok {
		for _, mech := range strings.Fields(strings.ToUpper(param)) {
			switch mech {
			case "LOGIN":
				hasLogin = true
			case "PLAIN":
				hasPlain = true
			}
		}
	}
	if hasLogin || !hasPlain {
		return &testLoginAuth{
			username: cfg.Username,
			password: cfg.Password,
			host:     cfg.Host,
		}
	}
	return smtp.PlainAuth("", cfg.Username, cfg.Password, cfg.Host)
}

type testLoginAuth struct {
	username string
	password string
	host     string
}

func (a *testLoginAuth) Start(server *smtp.ServerInfo) (string, []byte, error) {
	if !server.TLS && server.Name != "localhost" && server.Name != "127.0.0.1" && server.Name != "::1" {
		return "", nil, errors.New("未加密连接禁止使用 AUTH LOGIN")
	}
	if server.Name != a.host {
		return "", nil, errors.New("SMTP 主机名不匹配")
	}
	return "LOGIN", nil, nil
}

func (a *testLoginAuth) Next(fromServer []byte, more bool) ([]byte, error) {
	if !more {
		return nil, nil
	}
	challenge := strings.ToLower(strings.TrimSpace(string(fromServer)))
	switch {
	case strings.Contains(challenge, "username") || strings.Contains(challenge, "user"):
		return []byte(a.username), nil
	case strings.Contains(challenge, "password") || strings.Contains(challenge, "pass"):
		return []byte(a.password), nil
	default:
		return nil, fmt.Errorf("未知的 AUTH LOGIN 质询: %s", strings.TrimSpace(string(fromServer)))
	}
}
