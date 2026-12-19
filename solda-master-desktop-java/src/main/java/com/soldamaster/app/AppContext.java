package com.soldamaster.app;

import com.soldamaster.app.api.ApiClient;
import com.soldamaster.app.api.CatalogService;
import com.soldamaster.app.api.DashboardService;
import com.soldamaster.app.api.EntityService;
import com.soldamaster.app.api.ProductService;
import com.soldamaster.app.api.PurchaseService;
import com.soldamaster.app.api.SalesService;
import com.soldamaster.app.config.AppConfig;
import com.soldamaster.app.session.Navigator;
import com.soldamaster.app.session.Session;
import com.soldamaster.app.ui.CatalogCache;

/** Dependencias compartidas por todas las pantallas. */
public final class AppContext {
    private final AppConfig config;
    private final ApiClient api;
    private final Session session;
    private final CatalogCache catalogs = new CatalogCache();

    private final CatalogService catalogService;
    private final EntityService entityService;
    private final ProductService productService;
    private final SalesService salesService;
    private final PurchaseService purchaseService;
    private final DashboardService dashboardService;

    private Navigator navigator;

    public AppContext(AppConfig config, Session session) {
        this.config = config;
        this.session = session;
        this.api = new ApiClient(config, session.token());
        this.catalogService = new CatalogService(api);
        this.entityService = new EntityService(api);
        this.productService = new ProductService(api);
        this.salesService = new SalesService(api);
        this.purchaseService = new PurchaseService(api);
        this.dashboardService = new DashboardService(api);
    }

    public AppConfig config() {
        return config;
    }

    public ApiClient api() {
        return api;
    }

    public Session session() {
        return session;
    }

    public CatalogCache catalogs() {
        return catalogs;
    }

    public CatalogService catalogService() {
        return catalogService;
    }

    public EntityService entities() {
        return entityService;
    }

    public ProductService products() {
        return productService;
    }

    public SalesService sales() {
        return salesService;
    }

    public PurchaseService purchases() {
        return purchaseService;
    }

    public DashboardService dashboard() {
        return dashboardService;
    }

    public Navigator navigator() {
        return navigator;
    }

    public void setNavigator(Navigator navigator) {
        this.navigator = navigator;
    }
}
