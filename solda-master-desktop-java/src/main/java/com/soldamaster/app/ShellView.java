package com.soldamaster.app;

import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.session.NavSection;
import com.soldamaster.app.session.Navigator;
import com.soldamaster.app.session.Session;
import com.soldamaster.app.ui.Icons;
import com.soldamaster.app.ui.ModalDialog;
import com.soldamaster.app.ui.Ui;
import javafx.animation.Animation;
import javafx.animation.KeyFrame;
import javafx.animation.Timeline;
import javafx.application.Platform;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.Parent;
import javafx.scene.Scene;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.stage.Window;
import javafx.util.Duration;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Contenedor principal del Punto de Venta: encabezado global POS y vista de mostrador. */
public final class ShellView implements Navigator {
    private static final DateTimeFormatter TIME_FMT =
            DateTimeFormatter.ofPattern("hh:mm:ss a", Locale.forLanguageTag("es-PE"));
    private static final DateTimeFormatter DATE_FMT =
            DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.forLanguageTag("es-PE"));

    private final AppContext context;
    private final Session session;
    private final Runnable onLogout;

    private final StackPane root = new StackPane();
    private final BorderPane frame = new BorderPane();
    private final StackPane toastHost = new StackPane();
    private final PosView posView;

    private final Label clockLabel = new Label();
    private final Label dateLabel = new Label();
    private final Timeline clockTimeline;
    private volatile boolean sseRunning = true;

    public ShellView(AppContext context, Runnable onLogout) {
        this.context = context;
        this.session = context.session();
        this.onLogout = onLogout;
        context.setNavigator(this);
        context.api().setSessionExpiredHandler(() -> Platform.runLater(() -> {
            ModalDialog.info(ownerWindow(), "Sesión expirada",
                    "Tu sesión ya no es válida. Vuelve a iniciar sesión para continuar.");
            stopClock();
            onLogout.run();
        }));

        this.posView = new PosView(context);

        frame.setTop(buildPosHeader());
        frame.setCenter(posView);

        toastHost.getChildren().add(frame);
        toastHost.setPickOnBounds(false);
        root.getChildren().add(toastHost);

        clockTimeline = new Timeline(new KeyFrame(Duration.seconds(1), e -> updateClock()));
        clockTimeline.setCycleCount(Animation.INDEFINITE);
        updateClock();
        clockTimeline.play();

        context.catalogs().load(context.catalogService(), null,
                error -> toast(errorMessage(error, "No se pudieron cargar los catálogos."), true));
        startSseListener();
    }

    public Parent root() {
        return root;
    }

    public void attachShortcuts(Scene scene) {
        posView.registerShortcuts(scene);
        posView.focusSearch();
    }

    private Node buildPosHeader() {
        HBox header = new HBox(14);
        header.getStyleClass().add("pos-global-header");
        header.setAlignment(Pos.CENTER_LEFT);

        // Brand
        StackPane logo = new StackPane(Icons.icon("cart", 19, "#FFFFFF"));
        logo.getStyleClass().add("pos-brand-badge");

        Label title = new Label("SOLDA-MASTER POS");
        title.setStyle("-fx-font-size: 15px; -fx-font-weight: 800; -fx-text-fill: #0F172A;");
        Label terminal = new Label("Terminal 01");
        terminal.getStyleClass().add("pos-terminal-tag");
        HBox titleRow = new HBox(8, title, terminal);
        titleRow.setAlignment(Pos.CENTER_LEFT);

        Label subtitle = new Label("Ferretería y Suministros Industriales");
        subtitle.setStyle("-fx-font-size: 11px; -fx-text-fill: #64748B; -fx-font-weight: 600;");
        VBox brandText = new VBox(1, titleRow, subtitle);
        HBox brand = new HBox(10, logo, brandText);
        brand.setAlignment(Pos.CENTER_LEFT);

        // Connection pill
        Region dot = new Region();
        dot.setMinSize(8, 8);
        dot.setMaxSize(8, 8);
        dot.setStyle("-fx-background-color: #10B981; -fx-background-radius: 99;");
        Label connLbl = new Label("Conectado");
        connLbl.setStyle("-fx-font-size: 11px; -fx-font-weight: 700; -fx-text-fill: #065F46;");
        HBox connPill = new HBox(6, dot, connLbl);
        connPill.setAlignment(Pos.CENTER);
        connPill.getStyleClass().add("pos-conn-pill");

        // User & Role pill
        Label userLbl = new Label(session.displayName() + " · " + session.roleLabel());
        userLbl.setStyle("-fx-font-size: 11.5px; -fx-font-weight: 700; -fx-text-fill: #1E293B;");
        HBox userPill = new HBox(6, Icons.icon("users", 14, "#2563EB"), userLbl);
        userPill.setAlignment(Pos.CENTER);
        userPill.getStyleClass().add("pos-user-pill");

        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);

        // Shortcut hints (clickable + keyboard)
        HBox shortcuts = new HBox(6,
                shortcutChip("F2", "Buscar", false, posView::focusSearch),
                shortcutChip("F3", "Cliente", false, posView::openClientModal),
                shortcutChip("F4", "Cobrar", true, posView::openCheckoutModal),
                shortcutChip("F9", "Limpiar", false, posView::promptClearCart)
        );
        shortcuts.setAlignment(Pos.CENTER);

        // Clock
        clockLabel.setStyle("-fx-font-family: monospace; -fx-font-size: 13px; -fx-font-weight: 800; -fx-text-fill: #0F172A;");
        dateLabel.setStyle("-fx-font-size: 10.5px; -fx-text-fill: #64748B; -fx-font-weight: 600;");
        VBox clockBox = new VBox(1, clockLabel, dateLabel);
        clockBox.setAlignment(Pos.CENTER_RIGHT);
        clockBox.setPadding(new Insets(0, 8, 0, 10));
        clockBox.setStyle("-fx-border-color: transparent transparent transparent #E2E8F0; -fx-border-width: 0 0 0 1;");

        Button logoutBtn = Ui.iconButton("logout");
        Ui.tooltip(logoutBtn, "Cerrar sesión");
        logoutBtn.setOnAction(e -> {
            if (ModalDialog.confirm(ownerWindow(), "Cerrar sesión",
                    "¿Deseas salir de la sesión actual?", "Cerrar sesión", true)) {
                stopClock();
                onLogout.run();
            }
        });

        header.getChildren().addAll(brand, connPill, userPill, spacer, shortcuts, clockBox, logoutBtn);
        return header;
    }

    private Button shortcutChip(String key, String label, boolean primary, Runnable action) {
        Label k = new Label(key);
        k.getStyleClass().add(primary ? "pos-kbd-primary" : "pos-kbd");
        Label t = new Label(label);
        t.setStyle("-fx-font-size: 11px; -fx-font-weight: " + (primary ? "700" : "600")
                + "; -fx-text-fill: " + (primary ? "#1D4ED8" : "#475569") + ";");
        HBox content = new HBox(5, k, t);
        content.setAlignment(Pos.CENTER);
        Button chip = new Button();
        chip.setGraphic(content);
        chip.getStyleClass().add(primary ? "pos-shortcut-chip-primary" : "pos-shortcut-chip");
        chip.setOnAction(e -> action.run());
        return chip;
    }

    private void updateClock() {
        LocalDateTime now = LocalDateTime.now();
        clockLabel.setText(TIME_FMT.format(now).toUpperCase());
        dateLabel.setText(DATE_FMT.format(now));
    }

    private void stopClock() {
        sseRunning = false;
        if (clockTimeline != null) {
            clockTimeline.stop();
        }
    }

    /** Escucha eventos SSE del backend para refrescar catálogo y stock en tiempo real. */
    private void startSseListener() {
        Thread thread = new Thread(() -> {
            HttpClient client = HttpClient.newHttpClient();
            while (sseRunning) {
                try {
                    HttpRequest req = HttpRequest.newBuilder()
                            .uri(URI.create(context.config().baseUrl() + "/eventos/stream"))
                            .header("Accept", "text/event-stream")
                            .GET()
                            .build();
                    HttpResponse<java.io.InputStream> resp = client.send(req, HttpResponse.BodyHandlers.ofInputStream());
                    if (resp.statusCode() == 200) {
                        try (BufferedReader reader = new BufferedReader(
                                new InputStreamReader(resp.body(), StandardCharsets.UTF_8))) {
                            String line;
                            while (sseRunning && (line = reader.readLine()) != null) {
                                if (line.startsWith("data:")) {
                                    String data = line.substring(5).trim();
                                    if ("VENTA_CREADA".equals(data)
                                            || "STOCK_ACTUALIZADO".equals(data)
                                            || "COMPRA_REGISTRADA".equals(data)
                                            || "CLIENTE_ACTUALIZADO".equals(data)) {
                                        Platform.runLater(posView::loadData);
                                    }
                                }
                            }
                        }
                    }
                } catch (Exception ignored) {
                }
                if (sseRunning) {
                    try {
                        Thread.sleep(3000);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                        break;
                    }
                }
            }
        }, "pos-sse-listener");
        thread.setDaemon(true);
        thread.start();
    }

    @Override
    public void navigate(NavSection section) {
        // POS único: sin navegación multi-página.
    }

    @Override
    public void openPos() {
        posView.focusSearch();
    }

    @Override
    public void openVenta(int idVenta) {
        // No-op en modo POS simple.
    }

    @Override
    public void openOrden(int idOrden) {
        // No-op en modo POS simple.
    }

    @Override
    public void openCompra(int idCompra) {
        // No-op en modo POS simple.
    }

    @Override
    public void toast(String message, boolean error) {
        ModalDialog.toast(toastHost, message, error);
    }

    @Override
    public void refreshAll() {
        context.catalogs().reset();
        context.catalogs().load(context.catalogService(), null,
                error -> toast(errorMessage(error, "No se pudieron cargar los catálogos."), true));
        posView.loadData();
        toast("Catálogo actualizado.", false);
    }

    @Override
    public Window ownerWindow() {
        return root.getScene() == null ? null : root.getScene().getWindow();
    }

    private String errorMessage(Throwable error, String fallback) {
        if (error instanceof ApiException apiError) {
            return apiError.getMessage();
        }
        return fallback;
    }
}
