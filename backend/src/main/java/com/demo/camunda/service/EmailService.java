package com.demo.camunda.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.MimeMessage;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:noreply@company.com}")
    private String fromEmail;

    @Value("${app.mail.enabled:false}")
    private boolean mailEnabled;

    @Value("${app.mail.notification-email:}")
    private String notificationEmail;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    /** Cấp 1 (Trưởng phòng) đồng ý — chuyển lên cấp 2 */
    public void sendManagerApprovedEmail(String toEmail, String employeeName,
                                         String startDate, String endDate, String managerComment) {
        String subject = "🔄 Đơn nghỉ phép: Trưởng phòng đã duyệt — chờ Giám đốc xác nhận";
        String body = buildManagerApprovedEmailBody(employeeName, startDate, endDate, managerComment);
        sendHtmlEmail(toEmail, subject, body);
    }

    /** Cấp 1 (Trưởng phòng) từ chối — kết thúc */
    public void sendManagerRejectedEmail(String toEmail, String employeeName,
                                          String startDate, String endDate, String managerComment) {
        String subject = "❌ Đơn nghỉ phép bị từ chối bởi Trưởng phòng";
        String body = buildManagerRejectedEmailBody(employeeName, startDate, endDate, managerComment);
        sendHtmlEmail(toEmail, subject, body);
    }

    /** Cấp 2 (Giám đốc) đồng ý — hoàn tất */
    public void sendLeaveApprovedEmail(String toEmail, String employeeName,
                                       String startDate, String endDate, String hrComment) {
        String subject = "✅ Đơn nghỉ phép được phê duyệt hoàn tất";
        String body = buildApprovedEmailBody(employeeName, startDate, endDate, hrComment);
        sendHtmlEmail(toEmail, subject, body);
    }

    /** Cấp 2 (Giám đốc) từ chối */
    public void sendLeaveRejectedEmail(String toEmail, String employeeName,
                                       String startDate, String endDate, String comment) {
        String subject = "❌ Đơn nghỉ phép bị từ chối bởi Giám đốc";
        String body = buildRejectedEmailBody(employeeName, startDate, endDate, comment);
        sendHtmlEmail(toEmail, subject, body);
    }

    private void sendHtmlEmail(String to, String subject, String htmlBody) {
        if (!mailEnabled) {
            log.info("[EMAIL-MOCK] to={} subject={}", to, subject);
            log.debug("[EMAIL-MOCK] body={}", htmlBody);
            return;
        }

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromEmail);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(htmlBody, true);
            mailSender.send(message);
            log.info("email_sent to={} subject={}", to, subject);
        } catch (Exception e) {
            // Nuốt mọi lỗi gửi mail — KHÔNG để thoát ra worker (tránh làm kẹt process).
            // Bao gồm cả MessagingException và org.springframework.mail.MailException (auth/timeout).
            log.error("email_send_failed to={} subject={} error={}", to, subject, e.getMessage());
        }
    }

    private String buildManagerApprovedEmailBody(String employeeName, String startDate, String endDate, String managerComment) {
        return """
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: #2563eb; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                    <h2 style="margin: 0;">🔄 Trưởng phòng đã duyệt đơn của bạn</h2>
                </div>
                <div style="padding: 24px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
                    <p>Xin chào <strong>%s</strong>,</p>
                    <p>Đơn nghỉ phép của bạn đã được <strong>Trưởng phòng phê duyệt</strong> và đang chờ <strong>Giám đốc</strong> xác nhận lần cuối.</p>
                    <table style="width: 100%%; border-collapse: collapse; margin: 16px 0;">
                        <tr style="background:#e0e7ff"><td style="padding: 8px; font-weight: bold;">Từ ngày:</td><td style="padding: 8px;">%s</td></tr>
                        <tr><td style="padding: 8px; font-weight: bold;">Đến ngày:</td><td style="padding: 8px;">%s</td></tr>
                        <tr style="background:#e0e7ff"><td style="padding: 8px; font-weight: bold;">Ghi chú Trưởng phòng:</td><td style="padding: 8px;">%s</td></tr>
                    </table>
                    <p style="color: #6b7280; font-size: 13px;">Đây là email tự động từ hệ thống quản lý nghỉ phép.</p>
                </div>
            </div>
            """.formatted(employeeName, startDate, endDate,
                managerComment != null && !managerComment.isEmpty() ? managerComment : "Không có");
    }

    private String buildManagerRejectedEmailBody(String employeeName, String startDate, String endDate, String managerComment) {
        return """
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: #dc2626; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                    <h2 style="margin: 0;">❌ Trưởng phòng từ chối đơn của bạn</h2>
                </div>
                <div style="padding: 24px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
                    <p>Xin chào <strong>%s</strong>,</p>
                    <p>Đơn nghỉ phép của bạn đã bị <strong>Trưởng phòng từ chối</strong>.</p>
                    <table style="width: 100%%; border-collapse: collapse; margin: 16px 0;">
                        <tr style="background:#fee2e2"><td style="padding: 8px; font-weight: bold;">Từ ngày:</td><td style="padding: 8px;">%s</td></tr>
                        <tr><td style="padding: 8px; font-weight: bold;">Đến ngày:</td><td style="padding: 8px;">%s</td></tr>
                        <tr style="background:#fee2e2"><td style="padding: 8px; font-weight: bold;">Lý do từ chối:</td><td style="padding: 8px;">%s</td></tr>
                    </table>
                    <p>Vui lòng liên hệ Trưởng phòng để biết thêm chi tiết.</p>
                    <p style="color: #6b7280; font-size: 13px;">Đây là email tự động từ hệ thống quản lý nghỉ phép.</p>
                </div>
            </div>
            """.formatted(employeeName, startDate, endDate,
                managerComment != null && !managerComment.isEmpty() ? managerComment : "Không có");
    }

    private String buildApprovedEmailBody(String employeeName, String startDate, String endDate, String hrComment) {
        return """
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: #16a34a; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                    <h2 style="margin: 0;">✅ Đơn nghỉ phép được phê duyệt</h2>
                </div>
                <div style="padding: 24px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
                    <p>Xin chào <strong>%s</strong>,</p>
                    <p>Đơn nghỉ phép của bạn đã được phê duyệt:</p>
                    <table style="width: 100%%; border-collapse: collapse; margin: 16px 0;">
                        <tr><td style="padding: 8px; font-weight: bold;">Từ ngày:</td><td style="padding: 8px;">%s</td></tr>
                        <tr><td style="padding: 8px; font-weight: bold;">Đến ngày:</td><td style="padding: 8px;">%s</td></tr>
                        <tr><td style="padding: 8px; font-weight: bold;">Ghi chú HR:</td><td style="padding: 8px;">%s</td></tr>
                    </table>
                    <p style="color: #6b7280; font-size: 13px;">Đây là email tự động từ hệ thống quản lý nghỉ phép.</p>
                </div>
            </div>
            """.formatted(employeeName, startDate, endDate,
                hrComment != null && !hrComment.isEmpty() ? hrComment : "Không có");
    }

    private String buildRejectedEmailBody(String employeeName, String startDate, String endDate, String managerComment) {
        return """
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: #dc2626; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                    <h2 style="margin: 0;">❌ Đơn nghỉ phép bị từ chối</h2>
                </div>
                <div style="padding: 24px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
                    <p>Xin chào <strong>%s</strong>,</p>
                    <p>Đơn nghỉ phép của bạn đã bị từ chối:</p>
                    <table style="width: 100%%; border-collapse: collapse; margin: 16px 0;">
                        <tr><td style="padding: 8px; font-weight: bold;">Từ ngày:</td><td style="padding: 8px;">%s</td></tr>
                        <tr><td style="padding: 8px; font-weight: bold;">Đến ngày:</td><td style="padding: 8px;">%s</td></tr>
                        <tr><td style="padding: 8px; font-weight: bold;">Lý do từ chối:</td><td style="padding: 8px;">%s</td></tr>
                    </table>
                    <p>Vui lòng liên hệ quản lý để biết thêm chi tiết.</p>
                    <p style="color: #6b7280; font-size: 13px;">Đây là email tự động từ hệ thống quản lý nghỉ phép.</p>
                </div>
            </div>
            """.formatted(employeeName, startDate, endDate,
                managerComment != null && !managerComment.isEmpty() ? managerComment : "Không có");
    }
}
