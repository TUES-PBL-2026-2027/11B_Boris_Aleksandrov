package bg.callnine;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.List;
import java.util.Map;

/**
 * Sends one SMS reminder for each confirmed appointment in the next 24 hours.
 * SMS_PROVIDER: "smsgate" (SMS Gateway for Android, free with your own SIM),
 * "twilio" (trial credit) or empty to switch reminders off.
 */
@Component
class SmsReminders {
    private static final Logger log = LoggerFactory.getLogger(SmsReminders.class);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd.MM");
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");

    private final ClinicRepository repository;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final ObjectMapper json = new ObjectMapper();
    private final String provider, user, password, url, from;

    SmsReminders(ClinicRepository repository,
                 @Value("${SMS_PROVIDER:}") String provider,
                 @Value("${SMS_USER:}") String user,
                 @Value("${SMS_PASSWORD:}") String password,
                 @Value("${SMS_URL:https://api.sms-gate.app/3rdparty/v1/messages}") String url,
                 @Value("${SMS_FROM:}") String from) {
        this.repository = repository;
        this.provider = provider.trim().toLowerCase();
        this.user = user;
        this.password = password;
        this.url = url;
        this.from = from;
    }

    static String text(String clinic, LocalDateTime starts, String reference) {
        return "Напомняне: час в " + clinic + " на " + starts.format(DAY) + " в " + starts.format(TIME)
                + ". Код " + reference + ". За промяна се обадете на клиниката.";
    }

    // Bulgarian practice: send SMS to patients only between 9:00 and 20:00.
    static boolean quietHours(LocalDateTime now) {
        return now.getHour() < 9 || now.getHour() >= 20;
    }

    @Scheduled(initialDelay = 60_000, fixedDelay = 300_000)
    void run() {
        if (provider.isEmpty()) return;
        LocalDateTime now = LocalDateTime.now(SchedulingService.SOFIA);
        if (quietHours(now)) return;
        List<Map<String, Object>> due = repository.rows("""
                select a.appointment_id id, a.reference, a.starts_at::timestamp starts, p.phone, c.name clinic
                from appointments a
                join patients p on p.clinic_id = a.clinic_id and p.patient_id = a.patient_id
                join clinics c on c.clinic_id = a.clinic_id
                where a.clinic_id = ? and a.status = 'confirmed' and a.reminded_at is null
                  and a.starts_at > ? and a.starts_at <= ?
                order by a.starts_at limit 50""", now, now.plusHours(24));
        for (Map<String, Object> row : due) {
            LocalDateTime starts = ((java.sql.Timestamp) row.get("starts")).toLocalDateTime();
            String body = text((String) row.get("clinic"), starts, (String) row.get("reference"));
            try {
                send((String) row.get("phone"), body);
                repository.change("update appointments set reminded_at = now() where clinic_id = ? and appointment_id = ?", row.get("id"));
            } catch (Exception e) {
                // No phone number in the log; the next run retries.
                log.warn("SMS reminder for appointment {} failed: {}", row.get("id"), e.getMessage());
            }
        }
    }

    void send(String phone, String body) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder().timeout(Duration.ofSeconds(20))
                .header("Authorization", "Basic " + Base64.getEncoder()
                        .encodeToString((user + ":" + password).getBytes(StandardCharsets.UTF_8)));
        if (provider.equals("twilio")) {
            String form = "To=" + encode(phone) + "&From=" + encode(from) + "&Body=" + encode(body);
            request.uri(URI.create("https://api.twilio.com/2010-04-01/Accounts/" + encode(user) + "/Messages.json"))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(form));
        } else if (provider.equals("smsgate")) {
            String payload = json.writeValueAsString(Map.of(
                    "textMessage", Map.of("text", body), "phoneNumbers", List.of(phone)));
            request.uri(URI.create(url)).header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload));
        } else {
            throw new IllegalStateException("Unknown SMS_PROVIDER " + provider);
        }
        HttpResponse<String> response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() / 100 != 2) throw new IllegalStateException("HTTP " + response.statusCode());
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
