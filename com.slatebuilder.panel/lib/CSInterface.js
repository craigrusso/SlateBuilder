function CSInterface() {
    var THEME_COLOR_CHANGED_EVENT = "com.adobe.csxs.events.ThemeColorChanged";
    var SystemPath = {
        USER_DATA: "userData",
        COMMON_FILES: "commonFiles", 
        MY_DOCUMENTS: "myDocuments",
        APPLICATION: "application",
        EXTENSION: "extension",
        HOST_APPLICATION: "hostApplication"
    };

    this.SystemPath = SystemPath;

    this.getSystemPath = function(pathType) {
        if (window.__adobe_cep__ && window.__adobe_cep__.getSystemPath) {
            return window.__adobe_cep__.getSystemPath(pathType);
        }
        return "";
    };
    
    this.getAPIVersion = function() {
        if (window.__adobe_cep__ && window.__adobe_cep__.getAPIVersion) {
            return window.__adobe_cep__.getAPIVersion();
        }
        return "12.0.0"; // Default for CEP 12
    };
    
    this.getHostEnvironment = function() {
        if (window.__adobe_cep__ && window.__adobe_cep__.getHostEnvironment) {
            return JSON.parse(window.__adobe_cep__.getHostEnvironment());
        }
        return null;
    };

    this.evalScript = function(script, callback, engine) {
        if (callback === null || callback === undefined) {
            callback = function(result) {};
        }
        var targetEngine = engine || 'slatebuilder';
        try {
            // Prefer engine-scoped execution when available
            if (window.__adobe_cep__.evalScript.length >= 3) {
                window.__adobe_cep__.evalScript(script, callback, targetEngine);
                return;
            }
        } catch (e) {
            // Fallback to legacy signature
        }
        window.__adobe_cep__.evalScript(script, callback);
    };

    this.addEventListener = function(type, listener, obj) {
        window.__adobe_cep__.addEventListener(type, listener, obj);
    };

    this.removeEventListener = function(type, listener, obj) {
        window.__adobe_cep__.removeEventListener(type, listener, obj);
    };

    this.requestOpenExtension = function(extensionId, params) {
        window.__adobe_cep__.requestOpenExtension(extensionId, params);
    };

    this.getExtensions = function(extensionIds) {
        var extensionIdsStr = JSON.stringify(extensionIds);
        var extensionsStr = window.__adobe_cep__.getExtensions(extensionIdsStr);
        return JSON.parse(extensionsStr);
    };

    this.getHostEnvironment = function() {
        var hostEnvStr = window.__adobe_cep__.getHostEnvironment();
        return JSON.parse(hostEnvStr);
    };

    this.closeExtension = function() {
        window.__adobe_cep__.closeExtension();
    };

    this.getExtensionID = function() {
        return window.__adobe_cep__.getExtensionId();
    };

    this.registerInvalidCertificateCallback = function(callback) {
        return window.__adobe_cep__.registerInvalidCertificateCallback(callback);
    };

    this.registerKeyEventsInterest = function(keyEventsInterest) {
        return window.__adobe_cep__.registerKeyEventsInterest(JSON.stringify(keyEventsInterest));
    };

    this.setWindowTitle = function(title) {
        window.__adobe_cep__.invokeSync("setWindowTitle", title);
    };

    this.getWindowTitle = function() {
        return window.__adobe_cep__.invokeSync("getWindowTitle", "");
    };
}
