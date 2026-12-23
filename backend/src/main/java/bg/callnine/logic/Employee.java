package bg.callnine.logic;

/** Someone who can sign in. Only the hash of the password is known. */
public record Employee(int id, String passwordHash) {}
