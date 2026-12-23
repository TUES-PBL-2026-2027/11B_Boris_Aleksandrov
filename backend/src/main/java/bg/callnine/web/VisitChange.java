package bg.callnine.web;

import java.time.LocalDateTime;

/** Asks to find, move or cancel a visit. Staff send no phone; only a move needs a start. */
record VisitChange(String reference, String phone, LocalDateTime start) {}
