package bg.callnine.logic;

/** Someone who can sign in. We know only the fingerprint (hash) of the password. */
public record Employee(int id, String passwordHash) {}
