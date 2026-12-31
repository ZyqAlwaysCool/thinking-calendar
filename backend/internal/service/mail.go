package service

import (
	"backend/internal/model"
	"backend/internal/repository"
	appconfig "backend/pkg/config"
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"mime"
	"net"
	"net/smtp"
	"strings"
	"time"

	"github.com/spf13/viper"
	"go.uber.org/zap"
)

const (
	MailContentTypeText = "text"
	MailContentTypeHTML = "html"

	MailStatusPending = "pending"
	MailStatusSending = "sending"
	MailStatusSent    = "sent"
	MailStatusFailed  = "failed"

	defaultMailPort    = 465
	defaultMailTimeout = 10 * time.Second
	defaultMailTLSMode = "ssl"
	mailSendLimit      = 20
	mailSendMaxRetries = 3
)

var mailRetryDelays = []time.Duration{
	1 * time.Second,
	3 * time.Second,
}

type MailSendInput struct {
	To          string
	Subject     string
	Content     string
	ContentType string
	SendAt      time.Time
	UserID      string
	BizType     string
	BizMonth    string
}

type MailSendOutput struct {
	Id     string
	Status string
}

type MailService interface {
	Send(ctx context.Context, input MailSendInput) (*MailSendOutput, error)
	ProcessPending(ctx context.Context, now time.Time) error
	ListMailJobsByBiz(ctx context.Context, userID string, bizType string) ([]*model.MailJob, error)
}

type smtpConfig struct {
	host      string
	port      int
	username  string
	password  string
	fromEmail string
	fromName  string
	tlsMode   string
	timeout   time.Duration
}

func NewMailService(
	service *Service,
	mailRepo repository.MailRepository,
	config *viper.Viper,
) MailService {
	return &mailService{
		Service:    service,
		mailRepo:   mailRepo,
		smtpConfig: loadSmtpConfig(config),
	}
}

type mailService struct {
	*Service
	mailRepo   repository.MailRepository
	smtpConfig smtpConfig
	sendFunc   func(job *model.MailJob, cfg smtpConfig) (smtpSendResult, error)
}

// 创建邮件任务
func (s *mailService) Send(ctx context.Context, input MailSendInput) (*MailSendOutput, error) {
	if strings.TrimSpace(input.To) == "" || strings.TrimSpace(input.Subject) == "" {
		return nil, errors.New("邮件参数不完整")
	}
	now := input.SendAt
	if now.IsZero() {
		now = time.Now()
	}
	contentType := input.ContentType
	if contentType == "" {
		contentType = MailContentTypeText
	}

	jobID, err := s.sid.GenString()
	if err != nil {
		s.logger.Error("生成邮件任务 ID 失败", zap.Error(err))
		return nil, err
	}
	job := &model.MailJob{
		ID:          "mail_" + jobID,
		UserID:      strings.TrimSpace(input.UserID),
		BizType:     strings.TrimSpace(input.BizType),
		BizMonth:    strings.TrimSpace(input.BizMonth),
		To:          strings.TrimSpace(input.To),
		Subject:     input.Subject,
		Content:     input.Content,
		ContentType: contentType,
		SendAt:      now,
		Status:      MailStatusPending,
	}
	if err := s.mailRepo.CreateMailJob(ctx, job); err != nil {
		s.logger.Error("保存邮件任务失败", zap.Error(err))
		return nil, err
	}
	return &MailSendOutput{
		Id:     job.ID,
		Status: MailStatusPending,
	}, nil
}

// 处理待发送邮件
func (s *mailService) ProcessPending(ctx context.Context, now time.Time) error {
	config := s.resolveSMTPConfig(ctx)
	jobs, err := s.mailRepo.ListMailJobsByStatus(ctx, MailStatusPending, now, mailSendLimit)
	if err != nil {
		s.logger.Error("查询待发送邮件失败", zap.Error(err))
		return err
	}
	for _, job := range jobs {
		ok, err := s.mailRepo.UpdateMailJobStatusIf(ctx, job.ID, MailStatusPending, MailStatusSending)
		if err != nil {
			s.logger.Error("锁定邮件任务失败", zap.String("mail_id", job.ID), zap.Error(err))
			continue
		}
		if !ok {
			continue
		}
		sendResult, err := s.sendSMTPWithRetry(ctx, job, config)
		if err != nil {
			s.logger.Error(
				"发送邮件失败",
				zap.String("mail_id", job.ID),
				zap.String("remote_addr", sendResult.remoteAddr),
				zap.String("auth_method", sendResult.authMethod),
				zap.Int("attempts", sendResult.attempts),
				zap.Error(err),
			)
			if updateErr := s.mailRepo.UpdateMailJobStatus(ctx, job.ID, MailStatusFailed, nil, err.Error()); updateErr != nil {
				s.logger.Error("更新邮件失败状态失败", zap.String("mail_id", job.ID), zap.Error(updateErr))
			}
			continue
		}
		sentAt := time.Now()
		if err := s.mailRepo.UpdateMailJobStatus(ctx, job.ID, MailStatusSent, &sentAt, ""); err != nil {
			s.logger.Error("更新邮件状态失败", zap.String("mail_id", job.ID), zap.Error(err))
		}
	}
	return nil
}

// 按业务维度查询邮件任务
func (s *mailService) ListMailJobsByBiz(ctx context.Context, userID string, bizType string) ([]*model.MailJob, error) {
	if strings.TrimSpace(userID) == "" || strings.TrimSpace(bizType) == "" {
		return []*model.MailJob{}, nil
	}
	jobs, err := s.mailRepo.ListMailJobsByUserAndBizType(ctx, userID, bizType)
	if err != nil {
		s.logger.Error("查询业务邮件任务失败", zap.String("user_id", userID), zap.String("biz_type", bizType), zap.Error(err))
		return nil, err
	}
	return jobs, nil
}

type smtpSendResult struct {
	remoteAddr string
	authMethod string
	attempts   int
}

func (s *mailService) sendSMTPWithRetry(ctx context.Context, job *model.MailJob, cfg smtpConfig) (smtpSendResult, error) {
	sender := s.sendSMTP
	if s.sendFunc != nil {
		sender = s.sendFunc
	}
	var lastResult smtpSendResult
	var lastErr error
	for attempt := 1; attempt <= mailSendMaxRetries; attempt++ {
		result, err := sender(job, cfg)
		result.attempts = attempt
		lastResult = result
		if err == nil {
			return result, nil
		}
		lastErr = err
		if attempt >= mailSendMaxRetries {
			break
		}
		delay := retryDelayForAttempt(attempt)
		s.logger.Warn(
			"发送邮件失败，准备重试",
			zap.String("mail_id", job.ID),
			zap.String("remote_addr", result.remoteAddr),
			zap.String("auth_method", result.authMethod),
			zap.Int("attempt", attempt),
			zap.Duration("retry_after", delay),
			zap.Error(err),
		)
		if waitErr := waitWithContext(ctx, delay); waitErr != nil {
			return lastResult, lastErr
		}
	}
	return lastResult, lastErr
}

func retryDelayForAttempt(attempt int) time.Duration {
	idx := attempt - 1
	if idx >= 0 && idx < len(mailRetryDelays) {
		return mailRetryDelays[idx]
	}
	return mailRetryDelays[len(mailRetryDelays)-1]
}

func waitWithContext(ctx context.Context, delay time.Duration) error {
	if delay <= 0 {
		return nil
	}
	timer := time.NewTimer(delay)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-timer.C:
		return nil
	}
}

func (s *mailService) sendSMTP(job *model.MailJob, cfg smtpConfig) (smtpSendResult, error) {
	if cfg.host == "" || cfg.username == "" || cfg.password == "" || cfg.fromEmail == "" {
		return smtpSendResult{}, errors.New("SMTP 配置不完整")
	}
	addr := fmt.Sprintf("%s:%d", cfg.host, cfg.port)
	message := buildMailMessage(cfg.fromName, cfg.fromEmail, job.To, job.Subject, job.ContentType, job.Content)

	if cfg.tlsMode == "starttls" {
		return sendWithStartTLS(addr, cfg, job.To, message)
	}
	return sendWithSSL(addr, cfg, job.To, message)
}

func buildMailMessage(fromName string, fromEmail string, to string, subject string, contentType string, body string) []byte {
	encodedSubject := mime.QEncoding.Encode("utf-8", subject)
	from := fromEmail
	if strings.TrimSpace(fromName) != "" {
		from = fmt.Sprintf("%s <%s>", mime.QEncoding.Encode("utf-8", fromName), fromEmail)
	}
	mimeType := "text/plain; charset=UTF-8"
	if contentType == MailContentTypeHTML {
		mimeType = "text/html; charset=UTF-8"
	}
	headers := []string{
		fmt.Sprintf("From: %s", from),
		fmt.Sprintf("To: %s", to),
		fmt.Sprintf("Subject: %s", encodedSubject),
		"MIME-Version: 1.0",
		fmt.Sprintf("Content-Type: %s", mimeType),
		"",
	}
	return []byte(strings.Join(headers, "\r\n") + body)
}

func sendWithSSL(addr string, cfg smtpConfig, to string, message []byte) (smtpSendResult, error) {
	dialer := &net.Dialer{Timeout: cfg.timeout}
	conn, err := tls.DialWithDialer(dialer, "tcp4", addr, &tls.Config{ServerName: cfg.host})
	if err != nil {
		return smtpSendResult{}, err
	}
	defer conn.Close()

	result := smtpSendResult{remoteAddr: conn.RemoteAddr().String()}
	if err := conn.SetDeadline(time.Now().Add(cfg.timeout)); err != nil {
		return result, err
	}
	client, err := smtp.NewClient(conn, cfg.host)
	if err != nil {
		return result, err
	}
	defer client.Quit()

	authMethod, err := deliverSMTPMessage(client, cfg, to, message)
	result.authMethod = authMethod
	return result, err
}

func sendWithStartTLS(addr string, cfg smtpConfig, to string, message []byte) (smtpSendResult, error) {
	conn, err := net.DialTimeout("tcp4", addr, cfg.timeout)
	if err != nil {
		return smtpSendResult{}, err
	}
	defer conn.Close()

	result := smtpSendResult{remoteAddr: conn.RemoteAddr().String()}
	if err := conn.SetDeadline(time.Now().Add(cfg.timeout)); err != nil {
		return result, err
	}
	client, err := smtp.NewClient(conn, cfg.host)
	if err != nil {
		return result, err
	}
	defer client.Quit()

	if err := client.StartTLS(&tls.Config{ServerName: cfg.host}); err != nil {
		return result, err
	}
	authMethod, err := deliverSMTPMessage(client, cfg, to, message)
	result.authMethod = authMethod
	return result, err
}

func deliverSMTPMessage(client *smtp.Client, cfg smtpConfig, to string, message []byte) (string, error) {
	auth, authMethod := selectSMTPAuth(client, cfg)
	if err := client.Auth(auth); err != nil {
		return authMethod, err
	}
	if err := client.Mail(cfg.fromEmail); err != nil {
		return authMethod, err
	}
	if err := client.Rcpt(to); err != nil {
		return authMethod, err
	}
	writer, err := client.Data()
	if err != nil {
		return authMethod, err
	}
	if _, err := writer.Write(message); err != nil {
		_ = writer.Close()
		return authMethod, err
	}
	return authMethod, writer.Close()
}

// 按服务端 EHLO 声明优先选择 AUTH LOGIN，不支持时回退 AUTH PLAIN
func selectSMTPAuth(client *smtp.Client, cfg smtpConfig) (smtp.Auth, string) {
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
		return newLoginAuth(cfg.username, cfg.password, cfg.host), "LOGIN"
	}
	return smtp.PlainAuth("", cfg.username, cfg.password, cfg.host), "PLAIN"
}

type loginAuth struct {
	username string
	password string
	host     string
}

// 创建 SMTP AUTH LOGIN 认证器
func newLoginAuth(username string, password string, host string) smtp.Auth {
	return &loginAuth{
		username: username,
		password: password,
		host:     host,
	}
}

func isLocalSMTPServer(name string) bool {
	return name == "localhost" || name == "127.0.0.1" || name == "::1"
}

func (a *loginAuth) Start(server *smtp.ServerInfo) (string, []byte, error) {
	if !server.TLS && !isLocalSMTPServer(server.Name) {
		return "", nil, errors.New("未加密连接禁止使用 AUTH LOGIN")
	}
	if server.Name != a.host {
		return "", nil, errors.New("SMTP 主机名不匹配")
	}
	return "LOGIN", nil, nil
}

func (a *loginAuth) Next(fromServer []byte, more bool) ([]byte, error) {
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

func loadSmtpConfig(config *viper.Viper) smtpConfig {
	if config == nil {
		return smtpConfig{
			port:    defaultMailPort,
			timeout: defaultMailTimeout,
			tlsMode: defaultMailTLSMode,
		}
	}
	port := config.GetInt("mail.smtp.port")
	if port == 0 {
		port = defaultMailPort
	}
	timeout := config.GetDuration("mail.smtp.timeout")
	if timeout == 0 {
		timeout = defaultMailTimeout
	}
	tlsMode := strings.ToLower(strings.TrimSpace(config.GetString("mail.smtp.tls_mode")))
	if tlsMode == "" {
		tlsMode = defaultMailTLSMode
	}
	return smtpConfig{
		host:      strings.TrimSpace(config.GetString("mail.smtp.host")),
		port:      port,
		username:  strings.TrimSpace(config.GetString("mail.smtp.username")),
		password:  strings.TrimSpace(config.GetString("mail.smtp.password")),
		fromEmail: strings.TrimSpace(config.GetString("mail.smtp.from_email")),
		fromName:  strings.TrimSpace(config.GetString("mail.smtp.from_name")),
		tlsMode:   tlsMode,
		timeout:   timeout,
	}
}

func (s *mailService) resolveSMTPConfig(ctx context.Context) smtpConfig {
	if value, ok := appconfig.MailSMTPConfigFromContext(ctx); ok {
		return smtpConfig{
			host:      value.Host,
			port:      value.Port,
			username:  value.Username,
			password:  value.Password,
			fromEmail: value.FromEmail,
			fromName:  value.FromName,
			tlsMode:   value.TLSMode,
			timeout:   value.Timeout,
		}
	}
	return s.smtpConfig
}
