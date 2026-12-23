package bg.callnine.logic;

/**
 * A socket on the wall: anything that can send an SMS fits in it (Strategy pattern).
 * The reminder does not know who is behind it.
 */
public interface SmsSender {
    /** False when no provider is set up. */
    boolean isEnabled();

    /** Throws SmsException when the message was not accepted. */
    void send(String phone, String text);
}
