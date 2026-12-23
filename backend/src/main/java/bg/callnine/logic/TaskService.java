package bg.callnine.logic;

import org.springframework.stereotype.Service;

/** Fills the to-do list of the staff. */
@Service
public class TaskService {
    private static final int MAX_NOTE_LENGTH = 300;
    private static final int MAX_NAME_LENGTH = 80;
    private static final int MAX_CLINIC_LENGTH = 120;

    private final TaskRepository tasks;

    public TaskService(TaskRepository tasks) {
        this.tasks = tasks;
    }

    public void requestCallback(String phone, String note) {
        tasks.addCallback(Input.phone(phone), Input.text(note, MAX_NOTE_LENGTH));
    }

    /** Someone filled in the form on the home page. */
    public void requestDemo(String name, String clinic, String email) {
        tasks.addAdministrative(
                String.join(
                        " · ",
                        "Заявка за демо",
                        Input.text(name, MAX_NAME_LENGTH),
                        Input.text(clinic, MAX_CLINIC_LENGTH),
                        Input.email(email)));
    }

    public void markDone(int id) {
        if (!tasks.markDone(id)) throw new NotFoundException();
    }
}
