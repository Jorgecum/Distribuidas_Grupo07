package com.soldamaster.app;

import com.soldamaster.app.api.ApiClient;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.api.EntityService;
import com.soldamaster.app.config.AppConfig;
import com.soldamaster.app.model.Entidades.LoginResponse;
import com.soldamaster.app.session.Session;
import com.soldamaster.app.ui.Icons;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import javafx.application.Platform;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.PasswordField;
import javafx.scene.control.ProgressIndicator;
import javafx.scene.control.TextField;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;

import java.util.function.Consumer;

/** Pantalla de acceso. El backend no emite token: solo devuelve el perfil. */
public final class LoginView extends StackPane {
    private final AppConfig config;
    private final Consumer<Session> onLogin;
    private final TextField usuario = Ui.input("admin");
    private final PasswordField password = Ui.password("••••••••");
    private final Label error = new Label();
    private final HBox errorBox = new HBox(error);
    private final Button submit = Ui.primary("Ingresar", "logout");
    private final ProgressIndicator progress = new ProgressIndicator();

    public LoginView(AppConfig config, Consumer<Session> onLogin) {
        this.config = config;
        this.onLogin = onLogin;
        getStyleClass().add("login-root");
        setStyle("-fx-background-color: #F8FAFC;");

        HBox split = new HBox();
        split.setFillHeight(true);
        split.getChildren().addAll(brandPanel(), formPanel());
        HBox.setHgrow(formPanelHolder, Priority.ALWAYS);
        getChildren().add(split);
    }

    private final StackPane formPanelHolder = new StackPane();

    private Node brandPanel() {
        VBox panel = new VBox(26);
        panel.setPrefWidth(470);
        panel.setMinWidth(380);
        panel.setPadding(new Insets(46, 48, 44, 48));
        panel.setStyle("-fx-background-color: linear-gradient(to bottom right, #0F172A 0%, #1E293B 55%, #1E3A8A 100%);");

        HBox brand = new HBox(12);
        brand.setAlignment(Pos.CENTER_LEFT);
        StackPane mark = new StackPane(Icons.icon("cart", 20, "#FFFFFF"));
        mark.setStyle("-fx-background-color: #2563EB; -fx-background-radius: 11; -fx-min-width: 40; -fx-min-height: 40; -fx-max-width: 40; -fx-max-height: 40;");
        VBox brandText = new VBox(1, text("SOLDA-MASTER POS", "brand-title"), text("PUNTO DE VENTA · TERMINAL 01", "brand-subtitle"));
        brand.getChildren().addAll(mark, brandText);

        Region spacer = new Region();
        VBox.setVgrow(spacer, Priority.ALWAYS);

        Label eyebrow = text("FERRETERÍA Y SUMINISTROS INDUSTRIALES", "brand-subtitle");
        eyebrow.setStyle("-fx-text-fill: #60A5FA; -fx-font-size: 10.5px; -fx-font-weight: 800;");
        Label claim = new Label("Punto de venta\nrápido y directo\nen mostrador.");
        claim.setStyle("-fx-text-fill: #F8FAFC; -fx-font-size: 35px; -fx-font-weight: 800; -fx-line-spacing: 3px;");
        Label description = new Label(
                "Escanea códigos de barras, arma el ticket al instante y cobra al contado o a crédito con comprobante térmico.");
        description.setWrapText(true);
        description.setMaxWidth(340);
        description.setStyle("-fx-text-fill: #CBD5E1; -fx-font-size: 13.5px; -fx-line-spacing: 3px;");

        VBox features = new VBox(14,
                feature("search", "Búsqueda instantánea y lector de códigos [F2]"),
                feature("users", "Selección rápida de clientes DNI/RUC [F3]"),
                feature("cart", "Boleta, Factura y Nota de Venta con IGV"),
                feature("receipt", "Cobro al contado, crédito y ticket 80mm [F4]")
        );

        Label footer = new Label("© 2026 Solda-Master POS · Acceso exclusivo Administrador y Vendedor");
        footer.setStyle("-fx-text-fill: #94A3B8; -fx-font-size: 10.5px;");

        panel.getChildren().addAll(brand, spacer, eyebrow, claim, description, features, footer);
        return panel;
    }

    private Node feature(String icon, String text) {
        HBox row = new HBox(11);
        row.setAlignment(Pos.CENTER_LEFT);
        StackPane iconBox = new StackPane(Icons.icon(icon, 16, "#93C5FD"));
        iconBox.setStyle("-fx-background-color: rgba(37, 99, 235, 0.25); -fx-background-radius: 8; -fx-padding: 8;");
        Label label = new Label(text);
        label.setStyle("-fx-text-fill: #E2E8F0; -fx-font-size: 12.5px;");
        row.getChildren().addAll(iconBox, label);
        return row;
    }

    private Node formPanel() {
        VBox card = new VBox(20);
        card.setMaxWidth(420);
        card.setMaxHeight(Region.USE_PREF_SIZE);
        card.setPadding(new Insets(8));

        Label title = new Label("Iniciar sesión en Caja");
        title.setStyle("-fx-font-size: 25px; -fx-font-weight: 800; -fx-text-fill: #0F172A;");
        Label subtitle = new Label("Acceso habilitado solo para Administrador y Vendedor.");
        subtitle.setStyle("-fx-font-size: 12.5px; -fx-text-fill: #64748B;");

        error.setWrapText(true);
        error.getStyleClass().add("text-danger");
        errorBox.getStyleClass().addAll("alert", "alert-error");
        errorBox.setVisible(false);
        errorBox.setManaged(false);

        usuario.setPrefHeight(42);
        password.setPrefHeight(42);

        progress.setPrefSize(18, 18);
        progress.setVisible(false);
        progress.setManaged(false);

        submit.setPrefHeight(43);
        submit.setMaxWidth(Double.MAX_VALUE);
        submit.setOnAction(event -> login());
        password.setOnAction(event -> login());

        HBox submitRow = new HBox(10, submit, progress);
        submitRow.setAlignment(Pos.CENTER_LEFT);
        HBox.setHgrow(submit, Priority.ALWAYS);

        VBox form = new VBox(16,
                new VBox(4, title, subtitle),
                errorBox,
                Ui.field("Usuario", usuario),
                Ui.field("Contraseña", password),
                submitRow
        );
        form.setFillWidth(true);

        card.getChildren().add(form);
        formPanelHolder.getChildren().add(card);
        formPanelHolder.setPadding(new Insets(46, 56, 46, 56));
        formPanelHolder.setAlignment(Pos.CENTER);
        formPanelHolder.setMinWidth(520);
        HBox.setHgrow(formPanelHolder, Priority.ALWAYS);
        return formPanelHolder;
    }

    private Label text(String value, String styleClass) {
        Label label = new Label(value);
        label.getStyleClass().add(styleClass);
        return label;
    }

    private void login() {
        String user = usuario.getText() == null ? "" : usuario.getText().trim();
        String pass = password.getText() == null ? "" : password.getText();

        if (user.isBlank() || pass.isBlank()) {
            showError("Completa el usuario y la contraseña.");
            return;
        }

        hideError();
        setBusy(true);
        Async.supply(() -> {
            ApiClient api = new ApiClient(config);
            LoginResponse response = new EntityService(api).login(user, pass);
            if (response == null || response.idUsuario() == null
                    || response.token() == null || response.token().isBlank()) {
                throw new ApiException("El servidor no devolvió una sesión válida.", 500, "/auth/login");
            }
            Session session = Session.from(response);
            if (!session.isPosAllowed()) {
                throw new ApiException(
                        "Acceso denegado: el rol \"" + session.roleLabel()
                                + "\" no tiene permiso. Solo Administrador o Vendedor pueden ingresar.",
                        403, "/auth/login");
            }
            return session;
        }, session -> {
            setBusy(false);
            onLogin.accept(session);
        }, throwable -> {
            setBusy(false);
            showError(throwable instanceof ApiException apiError
                    ? apiError.getMessage()
                    : "No se pudo iniciar sesión. Inténtalo de nuevo.");
        });
    }

    private void setBusy(boolean busy) {
        progress.setVisible(busy);
        progress.setManaged(busy);
        submit.setDisable(busy);
        usuario.setDisable(busy);
        password.setDisable(busy);
    }

    private void showError(String message) {
        error.setText(message);
        errorBox.setVisible(true);
        errorBox.setManaged(true);
    }

    private void hideError() {
        errorBox.setVisible(false);
        errorBox.setManaged(false);
    }
}
