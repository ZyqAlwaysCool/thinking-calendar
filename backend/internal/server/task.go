/*
 * @Description:
 * @Author: zyq
 * @Date: 2025-12-12 16:56:59
 * @LastEditors: zyq
 * @LastEditTime: 2026-02-13 17:46:08
 */
package server

import (
	"backend/internal/task"
	"backend/pkg/log"
	"context"
	"time"

	"github.com/go-co-op/gocron"
	"go.uber.org/zap"
)

type TaskServer struct {
	log            *log.Logger
	scheduler      *gocron.Scheduler
	userTask       task.UserTask
	reportTask     task.ReportTask
	attendanceTask task.AttendanceTask
	mailTask       task.MailTask
}

func NewTaskServer(
	log *log.Logger,
	userTask task.UserTask,
	reportTask task.ReportTask,
	attendanceTask task.AttendanceTask,
	mailTask task.MailTask,
) *TaskServer {
	return &TaskServer{
		log:            log,
		userTask:       userTask,
		reportTask:     reportTask,
		attendanceTask: attendanceTask,
		mailTask:       mailTask,
	}
}
func (t *TaskServer) Start(ctx context.Context) error {
	gocron.SetPanicHandler(func(jobName string, recoverData interface{}) {
		t.log.Error("TaskServer Panic", zap.String("job", jobName), zap.Any("recover", recoverData))
	})

	if err := t.reportTask.Start(ctx); err != nil {
		t.log.Error("start report task failed", zap.Error(err))
	}
	if err := t.attendanceTask.Start(ctx); err != nil {
		t.log.Error("start attendance task failed", zap.Error(err))
	}
	if err := t.mailTask.Start(ctx); err != nil {
		t.log.Error("start mail task failed", zap.Error(err))
	}

	loc, err := time.LoadLocation("Asia/Shanghai")
	if err != nil {
		return err
	}
	t.scheduler = gocron.NewScheduler(loc)

	// _, err := t.scheduler.CronWithSeconds("0/30 * * * * *").Do(func() {
	// 	err := t.userTask.CheckUser(ctx)
	// 	if err != nil {
	// 		t.log.Error("检查用户任务失败", zap.Error(err))
	// 	}
	// })
	// if err != nil {
	// 	t.log.Error("检查用户任务失败", zap.Error(err))
	// }

	_, err = t.scheduler.CronWithSeconds("0/5 * * * * *").SingletonMode().Do(func() {
		err := t.reportTask.ProcessReportQueue(ctx)
		if err != nil {
			t.log.Error("处理报告队列任务失败", zap.Error(err))
		}
	})
	if err != nil {
		t.log.Error("注册报告队列定时任务失败", zap.Error(err))
	}

	_, err = t.scheduler.CronWithSeconds("0 0 9 * * *").SingletonMode().Do(func() {
		err := t.attendanceTask.ProcessAttendancePush(ctx)
		if err != nil {
			t.log.Error("处理补卡推送任务失败", zap.Error(err))
		}
	})
	if err != nil {
		t.log.Error("注册补卡推送定时任务失败", zap.Error(err))
	}

	_, err = t.scheduler.CronWithSeconds("0/5 * * * * *").SingletonMode().Do(func() {
		err := t.mailTask.ProcessMailQueue(ctx)
		if err != nil {
			t.log.Error("处理邮件队列任务失败", zap.Error(err))
		}
	})
	if err != nil {
		t.log.Error("注册邮件队列定时任务失败", zap.Error(err))
	}

	t.scheduler.StartBlocking()
	return nil
}
func (t *TaskServer) Stop(ctx context.Context) error {
	t.scheduler.Stop()
	if err := t.reportTask.Stop(ctx); err != nil {
		t.log.Error("stop report task failed", zap.Error(err))
	}
	if err := t.attendanceTask.Stop(ctx); err != nil {
		t.log.Error("stop attendance task failed", zap.Error(err))
	}
	if err := t.mailTask.Stop(ctx); err != nil {
		t.log.Error("stop mail task failed", zap.Error(err))
	}
	t.log.Info("TaskServer stop...")
	return nil
}
