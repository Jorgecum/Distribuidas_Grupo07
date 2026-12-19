package com.soldamaster.app;

import com.soldamaster.app.config.AppConfig;
import com.soldamaster.app.session.Session;
import javafx.application.Application;
import javafx.geometry.Rectangle2D;
import javafx.scene.Scene;
import javafx.stage.Screen;
import javafx.stage.Stage;

/** Punto de entrada del cliente de escritorio Solda Master. */
public final class SoldaMasterApp extends Application {
    private Stage stage;
    private AppConfig config;

    @Override
    public void start(Stage stage) {
        this.stage = stage;
        this.config = new AppConfig();

        stage.setTitle("Solda-Master POS · Punto de Venta");
        stage.setMinWidth(1080);
        stage.setMinHeight(680);
        showLogin();

        Rectangle2D bounds = Screen.getPrimary().getVisualBounds();
        stage.setWidth(Math.min(1460, bounds.getWidth() * 0.94));
        stage.setHeight(Math.min(920, bounds.getHeight() * 0.94));
        stage.centerOnScreen();
        stage.show();
    }

    private void showLogin() {
        LoginView login = new LoginView(config, this::showShell);
        Scene scene = new Scene(login, 1180, 760);
        applyStyles(scene);
        stage.setScene(scene);
        stage.setTitle("Solda-Master POS · Iniciar sesión");
    }

    private void showShell(Session session) {
        AppContext context = new AppContext(config, session);
        ShellView shell = new ShellView(context, this::showLogin);
        Scene scene = new Scene(shell.root());
        applyStyles(scene);
        shell.attachShortcuts(scene);
        stage.setScene(scene);
        stage.setTitle("Solda-Master POS · " + session.displayName() + " (" + session.roleLabel() + ")");
    }

    private void applyStyles(Scene scene) {
        scene.getStylesheets().add(SoldaMasterApp.class.getResource("/css/app.css").toExternalForm());
    }

    public static void main(String[] args) {
        launch(args);
    }
}
