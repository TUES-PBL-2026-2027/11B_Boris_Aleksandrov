package bg.callnine.data;

import bg.callnine.logic.CallRepository;
import bg.callnine.logic.FinishedCall;

import org.springframework.stereotype.Repository;

/** The storekeeper of phone calls: writes in PostgreSQL what was said and how it ended. */
@Repository
class JdbcCallRepository implements CallRepository {
    private final ClinicDatabase db;

    JdbcCallRepository(ClinicDatabase db) {
        this.db = db;
    }

    @Override
    public void save(FinishedCall call) {
        long start = call.startedAt().getEpochSecond();
        db.sql(
                        """
                        insert into calls(clinic_id,conversation_id,caller_phone,started_at,ended_at,summary)
                        values (:clinic,:conversation,nullif(:phone,''),
                                to_timestamp(:start),to_timestamp(:end),nullif(:summary,''))
                        on conflict (clinic_id,conversation_id) do nothing
                        """)
                .param("conversation", call.conversationId())
                .param("phone", call.callerPhone())
                .param("start", start)
                .param("end", start + call.seconds())
                .param("summary", call.summary())
                .update();
    }
}
