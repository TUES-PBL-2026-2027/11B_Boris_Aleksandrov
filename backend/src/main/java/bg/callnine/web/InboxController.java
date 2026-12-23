package bg.callnine.web;

import bg.callnine.logic.ScreenQueries;
import bg.callnine.logic.TaskService;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** Addresses behind the staff inbox. */
@RestController
@RequestMapping("/api/staff")
class InboxController {
    private final ScreenQueries queries;
    private final TaskService tasks;

    InboxController(ScreenQueries queries, TaskService tasks) {
        this.queries = queries;
        this.tasks = tasks;
    }

    @GetMapping("/activity")
    Map<String, Object> activity() {
        return queries.activity();
    }

    @PostMapping("/callback")
    void callback(@RequestBody CallbackRequest request) {
        tasks.requestCallback(request.phone(), request.note());
    }

    @PostMapping("/done/{id}")
    void done(@PathVariable int id) {
        tasks.markDone(id);
    }
}
