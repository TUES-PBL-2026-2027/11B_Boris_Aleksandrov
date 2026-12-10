package bg.callnine;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.*;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;

@Component
class AccessFilter extends OncePerRequestFilter {
    private final String staff;
    private final String voice;

    AccessFilter(
            @Value("${STAFF_USER:staff}") String user,
            @Value("${STAFF_PASSWORD}") String password,
            @Value("${TOOLS_SHARED_SECRET:}") String secret) {
        if (password.isBlank()) throw new IllegalArgumentException("Set STAFF_PASSWORD");
        staff =
                "Basic "
                        + Base64.getEncoder()
                                .encodeToString(
                                        (user + ":" + password).getBytes(StandardCharsets.UTF_8));
        voice = secret.isBlank() ? "" : "Bearer " + secret;
    }

    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        String path = request.getRequestURI();
        response.setHeader("Cache-Control", "no-store");
        if (!path.matches("/[A-Za-z0-9/-]+") || path.contains("//")) {
            response.setStatus(400);
            return;
        }
        if (path.equals("/health") || path.equals("/api/voice/post-call")) {
            chain.doFilter(request, response);
            return;
        }
        boolean isStaff = path.startsWith("/api/staff/");
        String expected = isStaff ? staff : path.startsWith("/api/voice/") ? voice : "";
        String actual = request.getHeader("Authorization");
        if (expected.isEmpty()
                || actual == null
                || !MessageDigest.isEqual(
                        expected.getBytes(StandardCharsets.UTF_8),
                        actual.getBytes(StandardCharsets.UTF_8))) {
            response.setStatus(401);
            return;
        }
        if (isStaff
                && !request.getMethod().equals("GET")
                && !"1".equals(request.getHeader("X-Staff-Action"))) {
            response.setStatus(403);
            return;
        }
        chain.doFilter(request, response);
    }
}
