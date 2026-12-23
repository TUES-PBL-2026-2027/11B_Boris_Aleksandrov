package bg.callnine.logic;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Keeps patients in a list. A patient's id is the position in it. */
class InMemoryPatients implements PatientRepository {
    private final List<String> phones = new ArrayList<>();

    int count() {
        return phones.size();
    }

    String phone(int id) {
        return phones.get(id);
    }

    @Override
    public Optional<Integer> findByPhone(String phone) {
        int id = phones.indexOf(phone);
        return id < 0 ? Optional.empty() : Optional.of(id);
    }

    @Override
    public int add(String name, String phone) {
        phones.add(phone);
        return phones.size() - 1;
    }

    @Override
    public boolean update(int id, String name, String phone) {
        throw new UnsupportedOperationException("Not needed by the booking tests");
    }

    @Override
    public boolean delete(int id) {
        throw new UnsupportedOperationException("Not needed by the booking tests");
    }
}
