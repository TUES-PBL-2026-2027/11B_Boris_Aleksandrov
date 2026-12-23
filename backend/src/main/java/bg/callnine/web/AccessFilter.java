package bg.callnine.web;

import bg.callnine.logic.LoginService;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.Optional;
import java.util.Set;

/**
 * The guard at the gate. Every request passes here first, before any controller.
 * Staff show an e-mail and a password (HTTP Basic). The phone assistant says a secret word.
 */
@Component
class AccessFilter extends OncePerRequestFilter {
    static final String EMPLOYEE = "employee";

    private static final String STAFF_PATH = "/api/staff/";
    private static final String VOICE_PATH = "/api/voice/";
    private static final String BASIC = "Basic ";
    private static final int MAX_LOGIN_LENGTH = 300;
    private static final Set<String> OPEN_TO_ALL =
            Set.of(
                    "GET /health",
                    "POST /api/demo",
                    "GET /api/public/catalog",
                    "GET /api/public/slots",
                    "POST /api/public/book",
                    "POST /api/public/visit",
                    "POST /api/public/move",
                    "POST /api/public/cancel",
                    // Checked by its signature instead, see WebhookSignature.
                    "POST /api/voice/post-call");

    private final LoginService logins;
    private final String voiceSecret;

    AccessFilter(LoginService logins, @Value("${TOOLS_SHARED_SECRET:}") String voiceSecret) {
        this.logins = logins;
        this.voiceSecret = voiceSecret;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        int refusal = check(request);
        if (refusal == HttpServletResponse.SC_OK) chain.doFilter(request, response);
        else response.setStatus(refusal);
    }

    /** 200 lets the request in; anything else is the answer to send back. */
    private int check(HttpServletRequest request) {
        String path = request.getRequestURI();
        // Refuses tricks such as //, .. and encoded characters that could hide the real address.
        if (!path.matches("/[A-Za-z0-9/:-]+") || path.contains("//")) return HttpServletResponse.SC_BAD_REQUEST;
        if (OPEN_TO_ALL.contains(request.getMethod() + " " + path)) return HttpServletResponse.SC_OK;
        if (path.startsWith(STAFF_PATH)) return checkStaff(request);
        if (path.startsWith(VOICE_PATH) && isVoiceAssistant(request)) return HttpServletResponse.SC_OK;
        return HttpServletResponse.SC_UNAUTHORIZED;
    }

    /** 401 means "I do not know you". 403 means "I know you, but you may not do this". */
    private int checkStaff(HttpServletRequest request) {
        Optional<Integer> employee = signIn(request.getHeader(HttpHeaders.AUTHORIZATION));
        if (employee.isEmpty()) return HttpServletResponse.SC_UNAUTHORIZED;
        // Another website cannot send this header, so it cannot act for a signed-in employee (CSRF).
        boolean reads = request.getMethod().equals("GET");
        if (!reads && !"1".equals(request.getHeader("X-Staff-Action"))) return HttpServletResponse.SC_FORBIDDEN;
        request.setAttribute(EMPLOYEE, employee.get());
        return HttpServletResponse.SC_OK;
    }

    /** The header is "Basic " followed by email:password in Base64. */
    private Optional<Integer> signIn(String header) {
        if (header == null || !header.startsWith(BASIC)) return Optional.empty();
        String login;
        try {
            login = new String(Base64.getDecoder().decode(header.substring(BASIC.length())), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException notBase64) {
            return Optional.empty();
        }
        int colon = login.indexOf(':');
        if (colon < 1 || login.length() > MAX_LOGIN_LENGTH) return Optional.empty();
        return logins.signIn(login.substring(0, colon), login.substring(colon + 1));
    }

    private boolean isVoiceAssistant(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (voiceSecret.isBlank() || header == null) return false;
        // isEqual takes the same time for every wrong secret, so the time gives no hint.
        return MessageDigest.isEqual(
                ("Bearer " + voiceSecret).getBytes(StandardCharsets.UTF_8),
                header.getBytes(StandardCharsets.UTF_8));
    }
}
