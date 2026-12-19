package com.soldamaster.app.ui;

import javafx.animation.PauseTransition;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Scene;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.ProgressIndicator;
import javafx.scene.effect.DropShadow;
import javafx.scene.input.KeyCode;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.stage.Modality;
import javafx.stage.Stage;
import javafx.stage.StageStyle;
import javafx.stage.Window;
import javafx.util.Duration;

import java.util.concurrent.atomic.AtomicBoolean;

/** Diálogos modales con el mismo lenguaje visual de la aplicación. */
public final class ModalDialog {
    private final Stage stage = new Stage(StageStyle.TRANSPARENT);
    private final VBox card = new VBox(16);
    private final VBox body = new VBox(14);
    private final Label errorLabel = new Label();
    private final HBox errorBox = new HBox(errorLabel);
    private final Button cancelButton = Ui.secondary("Cancelar");
    private final Button submitButton = Ui.primary("Guardar");
    private final ProgressIndicator progress = new ProgressIndicator();
    private Runnable onSubmit;
    private double dragX;
    private double dragY;

    public ModalDialog(Window owner, String title, String subtitle) {
        stage.initOwner(owner);
        stage.initModality(Modality.APPLICATION_MODAL);
        stage.setResizable(false);

        Label titleLabel = Ui.text(title, "text-headline");
        Label subtitleLabel = Ui.wrap(mutedText(subtitle));
        VBox titles = new VBox(2, titleLabel);
        if (subtitle != null && !subtitle.isBlank()) {
            titles.getChildren().add(subtitleLabel);
        }
        Region headerSpacer = new Region();
        HBox.setHgrow(headerSpacer, Priority.ALWAYS);
        Button close = Ui.iconButton("close");
        close.setOnAction(event -> stage.close());
        HBox header = new HBox(12, titles, headerSpacer, close);
        header.setAlignment(Pos.TOP_LEFT);
        header.setPadding(new Insets(0, 0, 4, 0));
        header.setOnMousePressed(event -> {
            dragX = event.getScreenX() - stage.getX();
            dragY = event.getScreenY() - stage.getY();
        });
        header.setOnMouseDragged(event -> {
            stage.setX(event.getScreenX() - dragX);
            stage.setY(event.getScreenY() - dragY);
        });

        errorLabel.setWrapText(true);
        errorLabel.getStyleClass().add("text-danger");
        errorLabel.setMaxWidth(Double.MAX_VALUE);
        errorBox.getStyleClass().addAll("alert", "alert-error");
        errorBox.setVisible(false);
        errorBox.setManaged(false);

        progress.setPrefSize(16, 16);
        progress.setVisible(false);
        progress.setManaged(false);

        submitButton.setDefaultButton(true);
        submitButton.setOnAction(event -> {
            if (onSubmit != null) {
                onSubmit.run();
            }
        });
        cancelButton.setCancelButton(true);
        cancelButton.setOnAction(event -> stage.close());

        Region footerSpacer = new Region();
        HBox.setHgrow(footerSpacer, Priority.ALWAYS);
        HBox footer = new HBox(10, progress, footerSpacer, cancelButton, submitButton);
        footer.setAlignment(Pos.CENTER_RIGHT);
        footer.setPadding(new Insets(4, 0, 0, 0));

        card.getStyleClass().add("dialog-root");
        card.getChildren().addAll(header, body, errorBox, footer);
        card.setEffect(new DropShadow(24, 0, 8, Color.rgb(15, 23, 42, 0.22)));
        card.setMaxWidth(640);
        card.setPrefWidth(560);

        StackPane backdrop = new StackPane(card);
        backdrop.setPadding(new Insets(20));
        backdrop.setStyle("-fx-background-color: transparent;");
        backdrop.setAlignment(Pos.CENTER);

        Scene scene = new Scene(backdrop);
        scene.setFill(Color.TRANSPARENT);
        scene.getStylesheets().add(ModalDialog.class.getResource("/css/app.css").toExternalForm());
        scene.setOnKeyPressed(event -> {
            if (event.getCode() == KeyCode.ESCAPE) {
                stage.close();
            }
        });
        stage.setScene(scene);
        stage.setOnShown(event -> {
            stage.setX((owner.getX() + owner.getWidth() / 2) - stage.getWidth() / 2);
            stage.setY((owner.getY() + owner.getHeight() / 2) - stage.getHeight() / 2);
        });
    }

    private Label mutedText(String subtitle) {
        Label label = new Label(subtitle == null ? "" : subtitle);
        label.getStyleClass().add("text-muted");
        return label;
    }

    public ModalDialog content(javafx.scene.Node... nodes) {
        body.getChildren().setAll(nodes);
        return this;
    }

    public ModalDialog submitText(String text) {
        submitButton.setText(text);
        return this;
    }

    public ModalDialog cancelText(String text) {
        cancelButton.setText(text);
        return this;
    }

    public ModalDialog onSubmit(Runnable action) {
        this.onSubmit = action;
        return this;
    }

    public ModalDialog width(double width) {
        card.setPrefWidth(width);
        card.setMaxWidth(width);
        return this;
    }

    public ModalDialog hideCancel() {
        cancelButton.setVisible(false);
        cancelButton.setManaged(false);
        return this;
    }

    public ModalDialog hideSubmit() {
        submitButton.setVisible(false);
        submitButton.setManaged(false);
        return this;
    }

    public void show() {
        stage.showAndWait();
    }

    public void open() {
        stage.show();
    }

    public void close() {
        stage.close();
    }

    public void setBusy(boolean busy) {
        progress.setVisible(busy);
        progress.setManaged(busy);
        submitButton.setDisable(busy);
        cancelButton.setDisable(busy);
    }

    public void showError(String message) {
        errorLabel.setText(message == null ? "No se pudo completar la operación." : message);
        errorBox.setVisible(true);
        errorBox.setManaged(true);
        stage.sizeToScene();
    }

    public void clearError() {
        errorBox.setVisible(false);
        errorBox.setManaged(false);
    }

    public Stage stage() {
        return stage;
    }

    /* ------------------------------ Atajos ------------------------------- */

    public static void info(Window owner, String title, String message) {
        ModalDialog dialog = new ModalDialog(owner, title, null);
        dialog.content(Ui.wrap(Ui.body(message)));
        dialog.submitText("Entendido");
        dialog.hideCancel();
        dialog.onSubmit(dialog::close);
        dialog.show();
    }

    public static void error(Window owner, String title, String message) {
        ModalDialog dialog = new ModalDialog(owner, title, null);
        dialog.content(Ui.wrap(Ui.body(message)));
        dialog.submitText("Cerrar");
        dialog.hideCancel();
        dialog.onSubmit(dialog::close);
        dialog.show();
    }

    public static boolean confirm(Window owner, String title, String message,
                                  String confirmText, boolean danger) {
        AtomicBoolean result = new AtomicBoolean(false);
        ModalDialog dialog = new ModalDialog(owner, title, null);
        dialog.content(Ui.wrap(Ui.body(message)));
        dialog.submitText(confirmText);
        dialog.onSubmit(() -> {
            result.set(true);
            dialog.close();
        });
        if (danger) {
            dialog.submitButton.getStyleClass().remove("btn-primary");
            dialog.submitButton.getStyleClass().add("btn-danger");
        }
        dialog.show();
        return result.get();
    }

    /** Notificación flotante no bloqueante. */
    public static void toast(StackPane host, String message, boolean error) {
        if (host == null) {
            return;
        }
        Label label = new Label(message);
        label.getStyleClass().add("toast-label");
        label.setWrapText(true);
        HBox toast = new HBox(8, Icons.icon(error ? "alert" : "check", 16,
                Color.web(error ? "#FEE2E2" : "#DCFCE7")), label);
        toast.setAlignment(Pos.CENTER_LEFT);
        toast.getStyleClass().add("toast");
        if (error) {
            toast.getStyleClass().add("toast-error");
        } else {
            toast.getStyleClass().add("toast-success");
        }
        toast.setMaxWidth(480);
        StackPane.setAlignment(toast, Pos.BOTTOM_CENTER);
        StackPane.setMargin(toast, new Insets(0, 0, 26, 0));
        host.getChildren().add(toast);
        PauseTransition pause = new PauseTransition(Duration.seconds(error ? 4.2 : 2.8));
        pause.setOnFinished(event -> host.getChildren().remove(toast));
        pause.play();
    }
}
