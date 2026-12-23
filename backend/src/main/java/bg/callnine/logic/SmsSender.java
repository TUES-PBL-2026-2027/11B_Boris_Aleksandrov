package bg.callnine.logic;

/** One way to send an SMS. Each provider is a class of its own (Strategy pattern). */
public interface SmsSender {
    /** False when no provider is set up. */
    boolean isEnabled();

    /** Throws SmsException when the message was not accepted. */
    void send(String phone, String text);
}
