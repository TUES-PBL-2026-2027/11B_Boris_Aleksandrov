package bg.callnine.logic;

/** The doormat: text that people type is wiped clean here, or it does not come in. */
public final class Input {
    private static final int MAX_PHONE_LENGTH = 40;
    private static final int MAX_EMAIL_LENGTH = 254;

    private Input() {}

    public static String text(String value, int maxLength) {
        if (value == null || value.isBlank()) throw new InvalidInputException("The text is empty");
        String clean = value.strip();
        if (clean.length() > maxLength) throw new InvalidInputException("The text is too long");
        return clean;
    }

    /** "0888 123 456" and "00359 888 123 456" both become "+359888123456". */
    public static String phone(String value) {
        String phone = text(value, MAX_PHONE_LENGTH).replaceAll("[ ()-]", "");
        if (phone.startsWith("00")) phone = "+" + phone.substring(2);
        if (phone.startsWith("0")) phone = "+359" + phone.substring(1);
        if (!phone.matches("\\+[1-9][0-9]{7,14}")) throw new InvalidInputException("Not a phone number");
        return phone;
    }

    public static String email(String value) {
        String email = text(value, MAX_EMAIL_LENGTH);
        if (!email.matches("[^@\\s]+@[^@\\s]+[.][^@\\s]+")) throw new InvalidInputException("Not an e-mail");
        return email;
    }
}
