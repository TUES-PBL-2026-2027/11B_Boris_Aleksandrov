package bg.callnine.logic;

import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

/** Describes the clinic to the staff app and the phone assistant. */
@Service
public class CatalogService {
    private final ScreenQueries queries;
    private final Clock clock;

    public CatalogService(ScreenQueries queries, Clock clock) {
        this.queries = queries;
        this.clock = clock;
    }

    /** Includes today's date, because the assistant has no calendar of its own. */
    public Map<String, Object> catalog() {
        Map<String, Object> catalog = new HashMap<>(queries.fullCatalog());
        catalog.put("today", LocalDate.now(clock));
        return catalog;
    }
}
