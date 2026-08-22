package com.demo.camunda.worker;

import com.demo.camunda.repository.UserRepository;
import com.demo.camunda.service.EmailService;
import io.camunda.zeebe.client.api.response.ActivatedJob;
import io.camunda.zeebe.client.api.worker.JobClient;
import io.camunda.zeebe.spring.client.annotation.JobWorker;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
public class SendEmailWorker {

    private static final Logger log = LoggerFactory.getLogger(SendEmailWorker.class);

    private final EmailService emailService;
    private final UserRepository userRepository;

    public SendEmailWorker(EmailService emailService, UserRepository userRepository) {
        this.emailService = emailService;
        this.userRepository = userRepository;
    }

    @JobWorker(type = "demo-leave:sendEmail", autoComplete = false)
    public void sendEmail(final JobClient client, final ActivatedJob job) {
        Map<String, Object> vars = job.getVariablesAsMap();

        String template      = job.getCustomHeaders().get("template");
        String employeeId    = (String) vars.getOrDefault("employeeId", "unknown");
        String employeeName  = (String) vars.getOrDefault("employeeName", "unknown");
        String startDate     = (String) vars.getOrDefault("startDate", "");
        String endDate       = (String) vars.getOrDefault("endDate", "");
        String managerComment = (String) vars.getOrDefault("managerComment", "");
        String hrComment     = (String) vars.getOrDefault("hrComment", "");

        // Lấy email trực tiếp từ thông tin user trong DB (không ghép chuỗi)
        String toEmail = userRepository.findByUsername(employeeId)
                .map(u -> u.getEmail())
                .filter(e -> e != null && !e.isBlank())
                .orElse(null);

        log.info("send_email_start template={} employeeId={} toEmail={} jobKey={}",
                template, employeeId, toEmail, job.getKey());

        if (toEmail == null) {
            log.warn("send_email_skipped employeeId={} reason=no_email_in_db", employeeId);
            client.newCompleteCommand(job.getKey())
                    .variables(Map.of("notificationSent", false))
                    .send()
                    .join();
            return;
        }

        try {
            switch (template) {
                case "manager-approved" ->
                    emailService.sendManagerApprovedEmail(toEmail, employeeName, startDate, endDate, managerComment);

                case "manager-rejected" ->
                    emailService.sendManagerRejectedEmail(toEmail, employeeName, startDate, endDate, managerComment);

                case "leave-approved" ->
                    emailService.sendLeaveApprovedEmail(toEmail, employeeName, startDate, endDate, hrComment);

                case "leave-rejected" ->
                    emailService.sendLeaveRejectedEmail(toEmail, employeeName, startDate, endDate, hrComment.isEmpty() ? managerComment : hrComment);

                case "leave-auto-rejected" ->
                    emailService.sendLeaveRejectedEmail(toEmail, employeeName, startDate, endDate,
                        (String) vars.getOrDefault("validationMessage", "Đơn không hợp lệ"));

                default ->
                    log.warn("send_email_unknown_template template={}", template);
            }

            client.newCompleteCommand(job.getKey())
                    .variables(Map.of("notificationSent", true))
                    .send()
                    .join();

            log.info("send_email_done template={} toEmail={}", template, toEmail);

        } catch (Exception ex) {
            log.error("send_email_failed template={} toEmail={} error={}", template, toEmail, ex.getMessage(), ex);
            client.newFailCommand(job.getKey())
                    .retries(job.getRetries() - 1)
                    .errorMessage(ex.getMessage())
                    .send()
                    .join();
        }
    }
}
