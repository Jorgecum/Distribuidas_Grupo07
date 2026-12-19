package com.soldamaster.app.util;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Locale;

public final class Formatters {
    private static final DecimalFormat MONEY = new DecimalFormat("#,##0.00", DecimalFormatSymbols.getInstance(Locale.US));
    private static final DecimalFormat NUMBER = new DecimalFormat("#,##0", DecimalFormatSymbols.getInstance(Locale.US));
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd MMM yyyy", new Locale("es", "PE"));
    private static final DateTimeFormatter DATE_SHORT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("dd MMM yyyy · HH:mm", new Locale("es", "PE"));
    private static final DateTimeFormatter DATE_TIME_SHORT = DateTimeFormatter.ofPattern("dd/MM/yy HH:mm");
    private static final DateTimeFormatter DATE_COMPACT = DateTimeFormatter.ofPattern("dd/MM/yy");
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");

    private Formatters() {
    }

    public static String money(BigDecimal value) {
        return "S/ " + MONEY.format(value == null ? BigDecimal.ZERO : value);
    }

    public static String money(double value) {
        return money(BigDecimal.valueOf(value));
    }

    public static String decimal(BigDecimal value) {
        return MONEY.format(value == null ? BigDecimal.ZERO : value);
    }

    public static String number(Number value) {
        return value == null ? "0" : NUMBER.format(value);
    }

    public static String date(LocalDate date) {
        return date == null ? "—" : DATE.format(date);
    }

    public static String dateShort(LocalDate date) {
        return date == null ? "—" : DATE_SHORT.format(date);
    }

    public static String dateCompact(LocalDate date) {
        return date == null ? "—" : DATE_COMPACT.format(date);
    }

    public static String dateTime(LocalDateTime dateTime) {
        return dateTime == null ? "—" : DATE_TIME.format(dateTime);
    }

    public static String dateTimeShort(LocalDateTime dateTime) {
        return dateTime == null ? "—" : DATE_TIME_SHORT.format(dateTime);
    }

    public static String time(LocalDateTime dateTime) {
        return dateTime == null ? "—" : TIME.format(dateTime);
    }

    public static BigDecimal parseMoney(String text) {
        if (text == null || text.isBlank()) {
            return BigDecimal.ZERO;
        }
        String cleaned = text.replace("S/", "").replace(" ", "").trim();
        int lastDot = cleaned.lastIndexOf('.');
        int lastComma = cleaned.lastIndexOf(',');
        if (lastDot >= 0 && lastComma >= 0) {
            if (lastComma > lastDot) {
                cleaned = cleaned.replace(".", "").replace(',', '.');
            } else {
                cleaned = cleaned.replace(",", "");
            }
        } else if (lastComma >= 0) {
            cleaned = cleaned.replace(",", ".");
        }
        try {
            return new BigDecimal(cleaned).setScale(2, RoundingMode.HALF_UP);
        } catch (NumberFormatException e) {
            return BigDecimal.ZERO;
        }
    }

    public static LocalDate parseDate(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        try {
            return LocalDate.parse(text.trim());
        } catch (DateTimeParseException e) {
            try {
                return LocalDate.parse(text.trim(), DATE_SHORT);
            } catch (DateTimeParseException ignored) {
                return null;
            }
        }
    }

    public static String today() {
        return LocalDate.now().toString();
    }
}
