package com.soldamaster.app.pages;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.model.Dashboard.ActividadDTO;
import com.soldamaster.app.model.Dashboard.ResumenDashboardDTO;
import com.soldamaster.app.model.Productos.ProductoResponse;
import com.soldamaster.app.session.NavSection;
import com.soldamaster.app.ui.AppPage;
import com.soldamaster.app.ui.Icons;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import com.soldamaster.app.util.Formatters;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.ProgressIndicator;
import javafx.scene.control.ScrollPane;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;
import javafx.scene.layout.ColumnConstraints;
import javafx.scene.layout.GridPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public final class DashboardPage implements AppPage {
    private record Data(ResumenDashboardDTO resumen, List<ActividadDTO> actividad,
                        List<ProductoResponse> productos) {
    }

    private final AppContext context;
    private final VBox content = new VBox(18);
    private final ScrollPane scroll = Ui.scroll(content);
    private boolean loading;

    public DashboardPage(AppContext context) {
        this.context = context;
        content.setPadding(new Insets(24, 28, 28, 28));
        content.getChildren().add(loadingView());
    }

    @Override
    public Node view() {
        return scroll;
    }

    @Override
    public void onShow() {
        load();
    }

    private void load() {
        if (loading) {
            return;
        }
        loading = true;
        Async.supply(() -> new Data(
                        context.dashboard().resumen(),
                        context.dashboard().actividad(),
                        context.products().all()),
                data -> {
                    loading = false;
                    render(data);
                },
                error -> {
                    loading = false;
                    renderError(error);
                });
    }

    private Node loadingView() {
        VBox box = new VBox(12, new ProgressIndicator());
        box.setAlignment(Pos.CENTER);
        box.setPadding(new Insets(120));
        return box;
    }

    private void renderError(Throwable error) {
        VBox box = new VBox(12,
                Icons.icon("alert", 30, "#B91C1C"),
                Ui.headline("No se pudo cargar el inicio"),
                Ui.wrap(Ui.muted(error instanceof com.soldamaster.app.api.ApiException api
                        ? api.getMessage() : "Verifica que el backend esté en ejecución.")));
        box.setAlignment(Pos.CENTER);
        box.setPadding(new Insets(90));
        Button retry = Ui.secondary("Reintentar", "refresh");
        retry.setOnAction(event -> load());
        box.getChildren().add(retry);
        content.getChildren().setAll(box);
    }

    private void render(Data data) {
        List<Node> blocks = new ArrayList<>();
        blocks.add(welcomeBanner());
        blocks.add(kpiGrid(data.resumen()));
        blocks.add(bottomGrid(data));
        content.getChildren().setAll(blocks);
    }

    private Node welcomeBanner() {
        VBox greeting = new VBox(3,
                Ui.text("Hola, " + context.session().displayName(), "text-title"),
                Ui.muted("Resumen de tu negocio hoy."));

        Button pos = Ui.primary("Nueva venta", "cart");
        pos.setOnAction(event -> context.navigator().openPos());
        Button report = Ui.secondary("Ver reportes", "report");
        report.setOnAction(event -> context.navigator().navigate(NavSection.REPORTES));
        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);
        HBox actions = new HBox(9, spacer, report, pos);
        actions.setAlignment(Pos.CENTER_RIGHT);

        HBox banner = new HBox(18, greeting, actions);
        banner.setAlignment(Pos.CENTER_LEFT);
        banner.setPadding(new Insets(19, 22, 19, 22));
        banner.setStyle("-fx-background-color: linear-gradient(to right, #FFFBEB, #FEF3C7); "
                + "-fx-background-radius: 15; -fx-border-radius: 15; -fx-border-color: #FDE68A;");
        return banner;
    }

    private Node kpiGrid(ResumenDashboardDTO resumen) {
        GridPane grid = new GridPane();
        grid.setHgap(14);
        grid.setVgap(14);
        for (int i = 0; i < 3; i++) {
            ColumnConstraints col = new ColumnConstraints();
            col.setPercentWidth(100.0 / 3);
            col.setHgrow(Priority.ALWAYS);
            grid.getColumnConstraints().add(col);
        }

        grid.add(kpi("Ventas de hoy", Formatters.money(resumen.ventasHoy()), "money", "#15803D", "#DCFCE7"), 0, 0);
        grid.add(kpi("Ventas del mes", Formatters.money(resumen.ventasMes()), "report", "#B45309", "#FEF3C7"), 1, 0);
        grid.add(kpi("Utilidad neta", Formatters.money(resumen.utilidadNeta()), "dashboard", "#1D4ED8", "#DBEAFE"), 2, 0);
        grid.add(kpi("Compras del mes", Formatters.money(resumen.comprasMes()), "truck", "#7C3AED", "#EDE9FE"), 0, 1);
        grid.add(kpi("Valor del inventario", Formatters.money(resumen.inventarioValor()), "box", "#0891B2", "#CFFAFE"), 1, 1);
        grid.add(kpi("Clientes registrados", Formatters.number(resumen.totalClientes()), "users", "#475569", "#F1F5F9"), 2, 1);
        grid.add(kpi("Productos", Formatters.number(resumen.totalProductos()), "package", "#475569", "#F1F5F9"), 0, 2);
        grid.add(kpi("Unidades en stock", Formatters.number(resumen.inventarioUnidades()), "package", "#475569", "#F1F5F9"), 1, 2);
        grid.add(kpi("Alertas de stock", Formatters.number(resumen.alertasStockCritico()), "alert", "#B91C1C", "#FEE2E2"), 2, 2);
        return grid;
    }

    private Node kpi(String label, String value, String icon, String color, String soft) {
        StackPane iconBox = new StackPane(Icons.icon(icon, 18, color));
        iconBox.setStyle("-fx-background-color: " + soft + "; -fx-background-radius: 10; -fx-padding: 10;");
        Label valueLabel = Ui.text(value, "kpi-value");
        valueLabel.setMinWidth(Region.USE_PREF_SIZE);
        Label labelLabel = Ui.text(label, "kpi-label");
        VBox text = new VBox(2, labelLabel, valueLabel);
        HBox.setHgrow(text, Priority.ALWAYS);
        text.setMaxWidth(Double.MAX_VALUE);
        HBox row = new HBox(12, iconBox, text);
        row.setAlignment(Pos.CENTER_LEFT);
        VBox card = new VBox(row);
        card.getStyleClass().add("kpi-card");
        VBox.setVgrow(card, Priority.ALWAYS);
        return card;
    }

    private Node bottomGrid(Data data) {
        List<ProductoResponse> criticos = data.productos().stream()
                .filter(ProductoResponse::stockCritico)
                .sorted(Comparator.comparingInt(ProductoResponse::stockSeguro))
                .limit(6)
                .toList();

        TableView<ProductoResponse> table = Ui.table(javafx.collections.FXCollections.observableArrayList(criticos),
                Ui.column("Producto", p -> p.nombreDescripcion(), 260),
                Ui.column("Stock", p -> String.valueOf(p.stockSeguro()), 70, Pos.CENTER_RIGHT),
                Ui.column("Mínimo", p -> String.valueOf(p.stockMinimo() == null ? 0 : p.stockMinimo()), 70, Pos.CENTER_RIGHT),
                Ui.column("Estado", p -> p.stockSeguro() == 0 ? "Agotado" : "Crítico", 90));
        table.setPrefHeight(245);
        table.setMaxHeight(245);
        table.setPlaceholder(Ui.emptyState("check", "Stock saludable", "Ningún producto está por debajo de su mínimo."));
        table.setOnMouseClicked(event -> {
            if (event.getClickCount() == 2 && table.getSelectionModel().getSelectedItem() != null) {
                context.navigator().navigate(NavSection.INVENTARIO);
            }
        });

        Button verInventario = Ui.ghost("Ver inventario", "back");
        verInventario.setOnAction(event -> context.navigator().navigate(NavSection.INVENTARIO));
        VBox stockCard = Ui.card(Ui.sectionHeader("Alertas de stock",
                "Productos en o por debajo del mínimo", verInventario), table);

        VBox feed = new VBox(0);
        if (data.actividad().isEmpty()) {
            feed.getChildren().add(Ui.emptyState("clock", "Sin actividad", "Aún no hay movimientos recientes."));
        } else {
            for (ActividadDTO item : data.actividad().stream().limit(9).toList()) {
                feed.getChildren().add(activityRow(item));
            }
        }
        VBox activityCard = Ui.card(Ui.sectionHeader("Últimos movimientos",
                "Ventas y kardex más recientes", Ui.badge("Tiempo real", "success")), feed);

        stockCard.setMaxWidth(Double.MAX_VALUE);
        activityCard.setMaxWidth(Double.MAX_VALUE);
        return new VBox(14, stockCard, activityCard);
    }

    private Node activityRow(ActividadDTO item) {
        String lower = item.label() == null ? "" : item.label().toLowerCase();
        String color = lower.contains("anulad") || lower.contains("salida") ? "#B91C1C"
                : lower.contains("entrada") ? "#15803D" : "#B45309";
        String soft = lower.contains("anulad") || lower.contains("salida") ? "#FEE2E2"
                : lower.contains("entrada") ? "#DCFCE7" : "#FEF3C7";
        CircleDot dot = new CircleDot(color);

        VBox text = new VBox(1,
                Ui.text(item.label() == null ? "Movimiento" : item.label(), "text-body"),
                Ui.muted(item.desc() == null ? "" : item.desc()));
        HBox.setHgrow(text, Priority.ALWAYS);
        Label time = Ui.caption(shortTime(item.time()));
        HBox row = new HBox(10, dot, text, time);
        row.setAlignment(Pos.CENTER_LEFT);
        row.setPadding(new Insets(7, 0, 7, 0));
        row.setStyle("-fx-border-color: transparent transparent #F1F5F9 transparent; -fx-border-width: 1;");
        return row;
    }

    private String shortTime(String time) {
        if (time == null) {
            return "";
        }
        String value = time.length() >= 16 ? time.substring(11, 16) : time;
        return value;
    }

    /** Punto de color con fondo suave. */
    private static final class CircleDot extends StackPane {
        CircleDot(String color) {
            Label dot = new Label();
            dot.setStyle("-fx-background-color: " + color + "; -fx-background-radius: 99; "
                    + "-fx-min-width: 8; -fx-min-height: 8; -fx-max-width: 8; -fx-max-height: 8;");
            getChildren().add(dot);
            setStyle("-fx-background-color: " + color + "22; -fx-background-radius: 99; -fx-padding: 7;");
            setMaxSize(24, 24);
            setMinSize(24, 24);
        }
    }
}
