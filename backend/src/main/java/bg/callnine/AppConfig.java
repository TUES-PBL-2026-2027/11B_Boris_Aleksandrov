package bg.callnine;

import bg.callnine.logic.LoginService;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Clock;
import java.time.ZoneId;

/** The toolbox. Makes the shared tools once, and Spring hands them to whoever asks in its constructor. */
@Configuration
class AppConfig {
    /** A bean, so the tests can stop the time. */
    @Bean
    Clock clock() {
        return Clock.system(ZoneId.of("Europe/Sofia"));
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /** Restarting with a new STAFF_PASSWORD changes the administrator's password. */
    @Bean
    ApplicationRunner firstAdmin(
            LoginService logins,
            @Value("${STAFF_USER:staff@callnine.local}") String email,
            @Value("${STAFF_PASSWORD}") String password) {
        return args -> logins.saveAdmin(email, password);
    }
}
