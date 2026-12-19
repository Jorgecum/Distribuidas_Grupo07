package com.soldamaster.app.pages;

import com.soldamaster.app.AppContext;
import com.soldamaster.app.api.ApiException;
import com.soldamaster.app.model.Catalogos.EstadoResponse;
import com.soldamaster.app.model.Catalogos.TipoEntidadResponse;
import com.soldamaster.app.model.Entidades.EntidadRequest;
import com.soldamaster.app.model.Entidades.EntidadResponse;
import com.soldamaster.app.model.PageResponse;
import com.soldamaster.app.ui.AppPage;
import com.soldamaster.app.ui.Icons;
import com.soldamaster.app.ui.ModalDialog;
import com.soldamaster.app.ui.PaginationBar;
import com.soldamaster.app.ui.Ui;
import com.soldamaster.app.util.Async;
import javafx.animation.PauseTransition;
import javafx.collections.FXCollections;
import javafx.collections.ObservableList;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Button;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.ProgressIndicator;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;
import javafx.scene.control.TextField;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;
import javafx.util.Duration;

import java.util.List;

/** CRUD de clientes, proveedores y empleados (sin DELETE: la API no lo expone). */
public final class EntidadesPage implements AppPage {
    private static final int PAGE_SIZE = 10;

    private final AppContext context;
    private final BorderPane root = new BorderPane();
    private final ObservableList<EntidadResponse> items = FXCollections.observableArrayList();
    private final TableView<EntidadResponse> table;
    private final TextField busqueda = Ui.input("Buscar por nombre o documento…");
    private final TextField tipoDocumento = Ui.input("Tipo de documento (DNI, RUC…)");
    private final ComboBox<String> tipoEntidad = new ComboBox<>();
    private final PaginationBar pagination = new PaginationBar().onPage(this::goToPage);
    private final PauseTransition debounce = new PauseTransition(Duration.millis(380));
    private int page;

    public EntidadesPage(AppContext context) {
        this.context = context;
        table = buildTable();
        root.setCenter(buildView());
        root.setPadding(new Insets(18, 20, 20, 20));

        tipoEntidad.setPromptText("Todos los tipos");
        tipoEntidad.getItems().add("Todos");
        tipoEntidad.getSelectionModel().selectFirst();
        tipoEntidad.setPrefWidth(180);

        Runnable reset = () -> {
            page = 0;
            load();
        };
        busqueda.textProperty().addListener((obs, old, value) -> {
            debounce.setOnFinished(event -> reset.run());
            debounce.playFromStart();
        });
        tipoDocumento.textProperty().addListener((obs, old, value) -> {
            debounce.setOnFinished(event -> reset.run());
            debounce.playFromStart();
        });
        tipoEntidad.valueProperty().addListener((obs, old, value) -> reset.run());
        context.catalogs().tiposEntidad.addListener(
                (javafx.collections.ListChangeListener<TipoEntidadResponse>) change -> syncTipos());
    }

    @Override
    public Node view() {
        return root;
    }

    @Override
    public void onShow() {
        if (context.catalogs().isLoaded()) {
            syncTipos();
        }
        load();
    }

    private Node buildView() {
        Button refresh = Ui.secondary("Actualizar", "refresh");
        refresh.setOnAction(event -> load());
        Button create = Ui.primary("Nueva entidad", "plus");
        create.setOnAction(event -> openForm(null));
        HBox header = Ui.sectionHeader("Directorio de entidades",
                "Clientes, proveedores y personal registrado", refresh, create);

        HBox filters = new HBox(10, busqueda, tipoEntidad, tipoDocumento);
        HBox.setHgrow(busqueda, Priority.ALWAYS);
        tipoDocumento.setPrefWidth(210);

        VBox card = Ui.card(header, filters, table, pagination);
        VBox.setVgrow(table, Priority.ALWAYS);
        VBox pageBox = new VBox(card);
        VBox.setVgrow(card, Priority.ALWAYS);
        return pageBox;
    }

    private TableView<EntidadResponse> buildTable() {
        TableView<EntidadResponse> tableView = Ui.table(items,
                Ui.column("Nombre / razón social", EntidadResponse::nombreRazonSocial, 270),
                Ui.column("Documento", e -> {
                    String doc = ((e.tipoDocumento() == null ? "" : e.tipoDocumento()) + " "
                            + (e.numeroDocumento() == null ? "" : e.numeroDocumento())).trim();
                    return doc.isBlank() ? "—" : doc;
                }, 150),
                Ui.column("Tipo", e -> e.idTipoEntidad() == null ? "Sin tipo" : e.idTipoEntidad().nombre(), 110),
                Ui.column("Contacto", e -> {
                    String mail = e.email() == null ? "" : e.email();
                    String phone = e.telefono() == null ? "" : e.telefono();
                    return !mail.isBlank() ? mail : (!phone.isBlank() ? phone : "—");
                }, 190),
                Ui.nodeColumn("Estado", e -> Ui.badge(
                        e.idEstado() == null ? "—" : e.idEstado().nombre(),
                        Ui.toneForStatus(e.idEstado() == null ? "" : e.idEstado().nombre())), 82),
                Ui.nodeColumn("", e -> {
                    Button edit = Ui.iconButton("edit");
                    Ui.tooltip(edit, "Editar entidad");
                    edit.setOnAction(event -> openForm(e));
                    return edit;
                }, 48));
        tableView.getColumns().get(0).setMinWidth(175);
        tableView.getColumns().get(1).setMinWidth(100);
        tableView.getColumns().get(2).setMinWidth(78);
        tableView.getColumns().get(3).setMinWidth(115);
        tableView.getColumns().get(4).setMinWidth(95);
        tableView.getColumns().get(5).setMinWidth(44);
        tableView.setRowFactory(ignored -> {
            javafx.scene.control.TableRow<EntidadResponse> row = new javafx.scene.control.TableRow<>();
            row.setOnMouseClicked(event -> {
                if (event.getClickCount() == 2 && !row.isEmpty()) {
                    openForm(row.getItem());
                }
            });
            return row;
        });
        return tableView;
    }

    private void syncTipos() {
        String selected = tipoEntidad.getValue();
        List<String> names = new java.util.ArrayList<>();
        names.add("Todos");
        context.catalogs().tiposEntidad.stream()
                .map(TipoEntidadResponse::nombre)
                .filter(java.util.Objects::nonNull)
                .forEach(names::add);
        tipoEntidad.getItems().setAll(names);
        if (selected != null && names.contains(selected)) {
            tipoEntidad.setValue(selected);
        } else {
            tipoEntidad.setValue("Todos");
        }
    }

    private void goToPage(int target) {
        page = Math.max(0, target);
        load();
    }

    private void load() {
        table.setPlaceholder(new ProgressIndicator());
        String tipo = tipoEntidad.getValue() == null ? "Todos" : tipoEntidad.getValue();
        String doc = tipoDocumento.getText() == null ? null : tipoDocumento.getText().trim();
        Async.supply(() -> context.entities().list(page, PAGE_SIZE,
                        "Todos".equalsIgnoreCase(tipo) ? "Todos" : tipo,
                        doc, busqueda.getText()),
                data -> render(data),
                error -> table.setPlaceholder(Ui.emptyState("alert",
                        "No se pudieron cargar las entidades", message(error))));
    }

    private void render(PageResponse<EntidadResponse> data) {
        items.setAll(data.content() == null ? List.of() : data.content());
        pagination.update(data.number(), data.totalPages(), data.totalElements());
        table.setPlaceholder(Ui.emptyState("users", "Sin entidades",
                "No hay resultados para los filtros actuales."));
    }

    private void openForm(EntidadResponse initial) {
        if (context.catalogs().estados.isEmpty() || context.catalogs().tiposEntidad.isEmpty()) {
            context.navigator().toast("Los catálogos aún se están cargando. Inténtalo de nuevo.", true);
            return;
        }
        boolean editing = initial != null;
        ModalDialog dialog = new ModalDialog(context.navigator().ownerWindow(),
                editing ? "Editar entidad" : "Nueva entidad",
                editing ? "Actualiza los datos del directorio." : "Registra un cliente, proveedor o empleado.")
                .width(650);
        TextField nombre = Ui.input("Ej. Ferretería Central S.A.C.");
        TextField docTipo = Ui.input("DNI / RUC");
        TextField docNumero = Ui.input("Número");
        TextField email = Ui.input("correo@ejemplo.com");
        TextField telefono = Ui.input("Teléfono");
        TextField direccion = Ui.input("Dirección");
        ComboBox<TipoEntidadResponse> tipo = Ui.combo(context.catalogs().tiposEntidad, "Tipo de entidad");
        ComboBox<EstadoResponse> estado = Ui.combo(context.catalogs().estados, "Estado");

        if (editing) {
            nombre.setText(initial.nombreRazonSocial());
            docTipo.setText(safe(initial.tipoDocumento()));
            docNumero.setText(safe(initial.numeroDocumento()));
            email.setText(safe(initial.email()));
            telefono.setText(safe(initial.telefono()));
            direccion.setText(safe(initial.direccion()));
            if (initial.idTipoEntidad() != null) {
                tipo.getItems().stream()
                        .filter(t -> t.idTipoEntidad().equals(initial.idTipoEntidad().idTipoEntidad()))
                        .findFirst().ifPresent(tipo::setValue);
            }
            if (initial.idEstado() != null) {
                estado.getItems().stream()
                        .filter(e -> e.idEstado().equals(initial.idEstado().idEstado()))
                        .findFirst().ifPresent(estado::setValue);
            }
        } else {
            Integer defaultEstado = context.catalogs().idEstadoActivo();
            if (defaultEstado != null) {
                estado.getItems().stream()
                        .filter(e -> e.idEstado().equals(defaultEstado))
                        .findFirst().ifPresent(estado::setValue);
            }
            tipo.getItems().stream()
                    .filter(t -> "CLIENTE".equalsIgnoreCase(t.nombre()))
                    .findFirst()
                    .or(() -> tipo.getItems().stream().findFirst())
                    .ifPresent(tipo::setValue);
        }

        if (estado.getValue() == null && !estado.getItems().isEmpty()) {
            estado.getSelectionModel().selectFirst();
        }
        if (!editing && tipo.getValue() == null && !tipo.getItems().isEmpty()) {
            tipo.getSelectionModel().selectFirst();
        }

        VBox content = new VBox(12,
                Ui.twoColumns(Ui.field("Nombre o razón social", nombre), Ui.field("Tipo de entidad", tipo)),
                Ui.twoColumns(Ui.field("Tipo de documento", docTipo), Ui.field("Número de documento", docNumero)),
                Ui.twoColumns(Ui.field("Correo", email), Ui.field("Teléfono", telefono)),
                Ui.field("Dirección", direccion),
                Ui.field("Estado", estado));
        dialog.content(content);
        dialog.submitText(editing ? "Guardar cambios" : "Crear entidad");
        dialog.onSubmit(() -> {
            dialog.clearError();
            String name = nombre.getText() == null ? "" : nombre.getText().trim();
            if (name.isBlank()) {
                dialog.showError("El nombre o razón social es obligatorio.");
                return;
            }
            if (name.length() > 150) {
                dialog.showError("El nombre no puede superar 150 caracteres.");
                return;
            }
            if (length(docTipo.getText()) > 20) {
                dialog.showError("El tipo de documento no puede superar 20 caracteres.");
                return;
            }
            if (length(docNumero.getText()) > 20) {
                dialog.showError("El número de documento no puede superar 20 caracteres.");
                return;
            }
            if (length(telefono.getText()) > 20) {
                dialog.showError("El teléfono no puede superar 20 caracteres.");
                return;
            }
            if (length(direccion.getText()) > 250) {
                dialog.showError("La dirección no puede superar 250 caracteres.");
                return;
            }
            if (length(email.getText()) > 100) {
                dialog.showError("El correo no puede superar 100 caracteres.");
                return;
            }
            if (estado.getValue() == null) {
                dialog.showError("Selecciona un estado válido.");
                return;
            }
            String mail = email.getText() == null ? "" : email.getText().trim();
            if (!mail.isBlank() && !mail.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                dialog.showError("El correo no tiene un formato válido.");
                return;
            }
            EntidadRequest request = new EntidadRequest(
                    nullIfBlank(docTipo.getText()), nullIfBlank(docNumero.getText()),
                    name, nullIfBlank(direccion.getText()), nullIfBlank(telefono.getText()),
                    nullIfBlank(mail), estado.getValue().idEstado(),
                    tipo.getValue() == null ? null : tipo.getValue().idTipoEntidad());
            dialog.setBusy(true);
            Async.supply(() -> editing
                            ? context.entities().update(initial.idEntidad(), request)
                            : context.entities().create(request),
                    saved -> {
                        dialog.setBusy(false);
                        dialog.close();
                        context.navigator().toast(editing ? "Entidad actualizada." : "Entidad creada.", false);
                        load();
                    },
                    error -> {
                        dialog.setBusy(false);
                        dialog.showError(message(error));
                    });
        });
        dialog.show();
    }

    private String nullIfBlank(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private int length(String value) {
        return value == null ? 0 : value.trim().length();
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }

    private String message(Throwable error) {
        return error instanceof ApiException api ? api.getMessage() : "Inténtalo de nuevo.";
    }
}
