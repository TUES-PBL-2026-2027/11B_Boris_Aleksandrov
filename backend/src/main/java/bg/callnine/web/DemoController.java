package bg.callnine.web;

import bg.callnine.logic.TaskService;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The waiter for the form on the home page.
 *
 * A controller is a waiter: it takes the order, gives it to the kitchen (a service) and
 * brings the plate back.
 */
@RestController
class DemoController {
    private final TaskService tasks;

    DemoController(TaskService tasks) {
        this.tasks = tasks;
    }

    record DemoForm(String name, String clinic, String email) {}

    @PostMapping("/api/demo")
    @ResponseStatus(HttpStatus.CREATED)
    void request(@RequestBody DemoForm form) {
        tasks.requestDemo(form.name(), form.clinic(), form.email());
    }
}
