package bg.callnine.web;

import bg.callnine.logic.ScreenQueries;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** Answers one question: "Are you well?" Docker and Kubernetes ask it every few seconds. */
@RestController
class HealthController {
    private final ScreenQueries queries;

    HealthController(ScreenQueries queries) {
        this.queries = queries;
    }

    /** Reads from the database, so it fails when the database is down. */
    @GetMapping("/health")
    Map<String, String> health() {
        queries.publicCatalog();
        return Map.of("status", "ok");
    }
}
