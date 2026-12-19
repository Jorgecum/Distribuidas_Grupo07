package com.soldamaster.app.ui;

import javafx.collections.ObservableList;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.PasswordField;
import javafx.scene.control.ScrollPane;
import javafx.scene.control.TableCell;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;
import javafx.scene.control.TextField;
import javafx.scene.control.Tooltip;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.util.Duration;

import java.util.List;
import java.util.function.Function;

/** Fábrica de componentes para mantener coherente el sistema visual. */
public final class Ui {
    private Ui() {
    }

    /* ------------------------------- Texto -------------------------------- */

    public static Label text(String value, String... classes) {
        Label label = new Label(value);
        label.getStyleClass().addAll(classes);
        return label;
    }

    public static Label title(String value) {
        return text(value, "text-title");
    }

    public static Label headline(String value) {
        return text(value, "text-headline");
    }

    public static Label section(String value) {
        return text(value, "text-section");
    }

    public static Label muted(String value) {
        return text(value, "text-muted");
    }

    public static Label caption(String value) {
        return text(value, "text-caption");
    }

    public static Label body(String value) {
        return text(value, "text-body");
    }

    public static Label wrap(Label label) {
        label.setWrapText(true);
        return label;
    }

    /* ------------------------------ Layout -------------------------------- */

    public static HBox hbox(double spacing, Node... children) {
        HBox box = new HBox(spacing, children);
        box.setAlignment(Pos.CENTER_LEFT);
        return box;
    }

    public static VBox vbox(double spacing, Node... children) {
        VBox box = new VBox(spacing, children);
        return box;
    }

    public static Region spacer() {
        Region region = new Region();
        HBox.setHgrow(region, Priority.ALWAYS);
        VBox.setVgrow(region, Priority.ALWAYS);
        return region;
    }

    public static Region vspacer() {
        Region region = new Region();
        VBox.setVgrow(region, Priority.ALWAYS);
        return region;
    }

    public static HBox rowBetween(Node left, Node right) {
        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);
        HBox row = new HBox(10, left, spacer, right);
        row.setAlignment(Pos.CENTER_LEFT);
        return row;
    }

    public static HBox sectionHeader(String title, String subtitle, Node... actions) {
        VBox titles = new VBox(2, section(title));
        if (subtitle != null && !subtitle.isBlank()) {
            titles.getChildren().add(muted(subtitle));
        }
        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);
        HBox row = new HBox(10);
        row.setAlignment(Pos.CENTER_LEFT);
        row.getChildren().addAll(titles, spacer);
        row.getChildren().addAll(actions);
        return row;
    }

    public static Region divider() {
        Region region = new Region();
        region.getStyleClass().add("divider");
        return region;
    }

    /* ------------------------------- Cards -------------------------------- */

    public static VBox card(Node... children) {
        VBox box = new VBox(12, children);
        box.getStyleClass().add("card");
        return box;
    }

    public static VBox card(double spacing, Node... children) {
        VBox box = new VBox(spacing, children);
        box.getStyleClass().add("card");
        return box;
    }

    public static VBox softBox(Node... children) {
        VBox box = new VBox(8, children);
        box.getStyleClass().add("card-soft");
        return box;
    }

    /* ------------------------------ Botones ------------------------------- */

    public static Button button(String text, String styleClass) {
        Button button = new Button(text);
        button.getStyleClass().add(styleClass);
        button.setMinWidth(Region.USE_PREF_SIZE);
        return button;
    }

    public static Button primary(String text) {
        return button(text, "btn-primary");
    }

    public static Button primary(String text, String icon) {
        Button button = primary(text);
        button.setGraphic(Icons.icon(icon, 15, Color.WHITE));
        button.setGraphicTextGap(7);
        return button;
    }

    public static Button secondary(String text) {
        return button(text, "btn-secondary");
    }

    public static Button secondary(String text, String icon) {
        Button button = secondary(text);
        button.setGraphic(Icons.icon(icon, 15, Color.web("#475569")));
        button.setGraphicTextGap(7);
        return button;
    }

    public static Button ghost(String text) {
        return button(text, "btn-ghost");
    }

    public static Button ghost(String text, String icon) {
        Button button = ghost(text);
        button.setGraphic(Icons.icon(icon, 15, Color.web("#475569")));
        button.setGraphicTextGap(6);
        return button;
    }

    public static Button danger(String text) {
        return button(text, "btn-danger");
    }

    public static Button success(String text) {
        return button(text, "btn-success");
    }

    public static Button iconButton(String icon) {
        Button button = new Button();
        button.getStyleClass().add("btn-icon");
        button.setGraphic(Icons.icon(icon, 16, Color.web("#64748B")));
        return button;
    }

    public static Button link(String text) {
        return button(text, "btn-link");
    }

    /* ------------------------------ Badges -------------------------------- */

    public static Label badge(String text, String tone) {
        Label label = new Label(text == null ? "—" : text);
        label.getStyleClass().addAll("badge", "badge-" + tone);
        return label;
    }

    public static String toneForStatus(String value) {
        if (value == null) {
            return "neutral";
        }
        String normalized = value.toUpperCase();
        if (normalized.contains("PAGAD") || normalized.contains("CANCELAD")
                || normalized.contains("APROBAD") || normalized.contains("ACTIVO")
                || normalized.contains("ENTRADA") || normalized.contains("COMPLET")) {
            return "success";
        }
        if (normalized.contains("CREDITO") || normalized.contains("CRÉDITO")
                || normalized.contains("PENDIENTE") || normalized.contains("POR COBRAR")
                || normalized.contains("PARCIAL")) {
            return "warning";
        }
        if (normalized.contains("RECHAZ") || normalized.contains("ANULAD")
                || normalized.contains("VENCID") || normalized.contains("CRITIC")) {
            return "danger";
        }
        return "info";
    }

    /* ---------------------------- Formularios ----------------------------- */

    public static TextField input(String prompt) {
        TextField field = new TextField();
        field.setPromptText(prompt);
        field.setMaxWidth(Double.MAX_VALUE);
        return field;
    }

    public static PasswordField password(String prompt) {
        PasswordField field = new PasswordField();
        field.setPromptText(prompt);
        field.setMaxWidth(Double.MAX_VALUE);
        return field;
    }

    public static <T> ComboBox<T> combo(ObservableList<T> items, String prompt) {
        ComboBox<T> combo = new ComboBox<>(items);
        combo.setPromptText(prompt);
        combo.setMaxWidth(Double.MAX_VALUE);
        return combo;
    }

    public static <T> ComboBox<T> combo(List<T> items, String prompt) {
        ComboBox<T> combo = new ComboBox<>();
        combo.getItems().setAll(items);
        combo.setPromptText(prompt);
        combo.setMaxWidth(Double.MAX_VALUE);
        return combo;
    }

    public static VBox field(String label, Node control) {
        Label caption = text(label, "field-label");
        VBox box = new VBox(5, caption, control);
        box.setFillWidth(true);
        return box;
    }

    public static VBox field(String label, Node control, String hint) {
        VBox box = field(label, control);
        box.getChildren().add(text(hint, "field-hint"));
        return box;
    }

    public static HBox twoColumns(Node left, Node right) {
        HBox.setHgrow(left, Priority.ALWAYS);
        HBox.setHgrow(right, Priority.ALWAYS);
        if (left instanceof Region leftRegion) {
            leftRegion.setMaxWidth(Double.MAX_VALUE);
        }
        if (right instanceof Region rightRegion) {
            rightRegion.setMaxWidth(Double.MAX_VALUE);
        }
        HBox row = new HBox(12, left, right);
        row.setAlignment(Pos.TOP_LEFT);
        return row;
    }

    /* ------------------------------- Scroll -------------------------------- */

    public static ScrollPane scroll(Node content) {
        ScrollPane scroll = new ScrollPane(content);
        scroll.setFitToWidth(true);
        scroll.setHbarPolicy(ScrollPane.ScrollBarPolicy.NEVER);
        scroll.setVbarPolicy(ScrollPane.ScrollBarPolicy.AS_NEEDED);
        if (content instanceof Region region) {
            region.setMaxWidth(Double.MAX_VALUE);
        }
        return scroll;
    }

    public static VBox page(double spacing, Node... children) {
        VBox box = new VBox(spacing, children);
        box.setFillWidth(true);
        return box;
    }

    /* ------------------------------- Tablas -------------------------------- */

    public static <T> TableView<T> table(ObservableList<T> items, TableColumn<T, ?>... columns) {
        TableView<T> table = new TableView<>(items);
        table.getColumns().addAll(columns);
        table.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY_FLEX_LAST_COLUMN);
        table.setFixedCellSize(43);
        table.setPlaceholder(Ui.muted("Sin registros para mostrar."));
        table.setMaxHeight(Double.MAX_VALUE);
        VBox.setVgrow(table, Priority.ALWAYS);
        return table;
    }

    public static <T> TableColumn<T, String> column(String title, Function<T, String> value, double width) {
        return column(title, value, width, Pos.CENTER_LEFT);
    }

    public static <T> TableColumn<T, String> column(String title, Function<T, String> value, double width, Pos alignment) {
        TableColumn<T, String> column = new TableColumn<>(title);
        column.setPrefWidth(width);
        column.setMinWidth(Math.max(55, width * 0.65));
        column.setCellValueFactory(cell -> new javafx.beans.property.ReadOnlyStringWrapper(
                value.apply(cell.getValue())));
        column.setCellFactory(ignored -> new TableCell<>() {
            @Override
            protected void updateItem(String item, boolean empty) {
                super.updateItem(item, empty);
                setText(empty ? null : item);
                setAlignment(alignment);
                if (!empty && item != null && item.length() > 42) {
                    setTooltip(new Tooltip(item));
                } else {
                    setTooltip(null);
                }
            }
        });
        return column;
    }

    public static <T> TableColumn<T, Node> nodeColumn(String title, Function<T, Node> value, double width) {
        TableColumn<T, Node> column = new TableColumn<>(title);
        column.setPrefWidth(width);
        column.setCellValueFactory(cell -> new javafx.beans.property.ReadOnlyObjectWrapper<>(
                value.apply(cell.getValue())));
        column.setCellFactory(ignored -> new TableCell<>() {
            @Override
            protected void updateItem(Node item, boolean empty) {
                super.updateItem(item, empty);
                setText(null);
                setGraphic(empty ? null : item);
                setAlignment(Pos.CENTER_LEFT);
            }
        });
        return column;
    }

    public static VBox emptyState(String icon, String title, String description) {
        VBox box = new VBox(8);
        box.setAlignment(Pos.CENTER);
        box.setPadding(new Insets(34, 18, 34, 18));
        Node graphic = Icons.icon(icon, 28, Color.web("#CBD5E1"));
        Label titleLabel = text(title, "h3");
        Label descLabel = wrap(muted(description));
        descLabel.setAlignment(Pos.CENTER);
        descLabel.setTextAlignment(javafx.scene.text.TextAlignment.CENTER);
        box.getChildren().addAll(graphic, titleLabel, descLabel);
        return box;
    }

    public static HBox infoPill(String icon, String text, String tone) {
        Label label = badge(text, tone);
        label.setGraphic(Icons.icon(icon, 13, Color.web("#475569")));
        label.setGraphicTextGap(5);
        HBox box = new HBox(label);
        box.setAlignment(Pos.CENTER_LEFT);
        return box;
    }

    public static void tooltip(Node node, String text) {
        Tooltip tooltip = new Tooltip(text);
        tooltip.setShowDelay(Duration.millis(250));
        Tooltip.install(node, tooltip);
    }
}
