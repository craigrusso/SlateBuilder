(function (global) {
    'use strict';

    var cep = global.__adobe_cep__ || null;

    function ensureCEP() {
        if (!cep) {
            cep = global.__adobe_cep__ || null;
        }
        if (!cep) {
            throw new Error('CSInterface: CEP environment is not available.');
        }
        return cep;
    }

    function tryGetCEP() {
        try {
            return ensureCEP();
        } catch (error) {
            console.warn('CSInterface: CEP environment unavailable yet.', error);
            return null;
        }
    }

    function safeJSONParse(value, fallback) {
        if (typeof value !== 'string') {
            return fallback;
        }
        try {
            return JSON.parse(value);
        } catch (error) {
            console.warn('CSInterface: Failed to parse JSON payload.', error);
            return fallback;
        }
    }

    var SystemPath = {
        USER_DATA: 'userData',
        COMMON_FILES: 'commonFiles',
        MY_DOCUMENTS: 'myDocuments',
        APPLICATION: 'application',
        EXTENSION: 'extension',
        HOST_APPLICATION: 'hostApplication'
    };

    function CSEvent(type, scope, appId, extensionId) {
        var cepInterface = tryGetCEP();
        this.type = type;
        this.scope = scope || 'APPLICATION';
        this.appId = appId || (cepInterface ? cepInterface.getCurrentApplicationId() : '');
        this.extensionId = extensionId || (cepInterface ? cepInterface.getExtensionId() : '');
        this.data = '';
    }

    function _CSInterface() {
        var cepInterface = tryGetCEP();
        this.hostEnvironment = cepInterface ? safeJSONParse(cepInterface.getHostEnvironment(), null) : null;
        this.SystemPath = SystemPath;
        this.THEME_COLOR_CHANGED_EVENT = _CSInterface.THEME_COLOR_CHANGED_EVENT;
        this.APPLICATION_ACTIVATED_EVENT = _CSInterface.APPLICATION_ACTIVATED_EVENT;
        this.APPLICATION_DEACTIVATED_EVENT = _CSInterface.APPLICATION_DEACTIVATED_EVENT;
    }

    _CSInterface.prototype.getSystemPath = function (pathType) {
        return ensureCEP().getSystemPath(pathType);
    };

    _CSInterface.prototype.closeExtension = function () {
        ensureCEP().closeExtension();
    };

    _CSInterface.prototype.getExtensionID = function () {
        return ensureCEP().getExtensionId();
    };

    _CSInterface.prototype.getHostEnvironment = function () {
        this.hostEnvironment = safeJSONParse(ensureCEP().getHostEnvironment(), null);
        return this.hostEnvironment;
    };

    _CSInterface.prototype.requestOpenExtension = function (extensionId, params) {
        ensureCEP().requestOpenExtension(extensionId, params || '');
    };

    _CSInterface.prototype.getExtensions = function (extensionIds) {
        var ids = Array.isArray(extensionIds) ? extensionIds : [];
        return safeJSONParse(ensureCEP().getExtensions(JSON.stringify(ids)), []);
    };

    _CSInterface.prototype.addEventListener = function (type, listener, obj) {
        ensureCEP().addEventListener(type, listener, obj || {});
    };

    _CSInterface.prototype.removeEventListener = function (type, listener, obj) {
        ensureCEP().removeEventListener(type, listener, obj || {});
    };

    _CSInterface.prototype.dispatchEvent = function (event) {
        if (!event || !event.type) {
            throw new Error('CSInterface.dispatchEvent: event with a type is required.');
        }
        ensureCEP().dispatchEvent(event);
    };

    _CSInterface.prototype.evalScript = function (script, callback, engineOrOptions) {
        var cepInterface = ensureCEP();
        var cb = typeof callback === 'function' ? callback : function () {};

        if (typeof engineOrOptions === 'string' && cepInterface.evalScript.length >= 3) {
            return cepInterface.evalScript(script, cb, engineOrOptions);
        }

        if (engineOrOptions && typeof engineOrOptions === 'object') {
            var engineName = typeof engineOrOptions.engineName === 'string' ? engineOrOptions.engineName : undefined;
            var errorCallback = typeof engineOrOptions.errorCallback === 'function' ? engineOrOptions.errorCallback : function () {};
            if (engineName && cepInterface.evalScript.length >= 3) {
                return cepInterface.evalScript(script, cb, engineName, errorCallback);
            }
        }

        return cepInterface.evalScript(script, cb);
    };

    _CSInterface.prototype.registerInvalidCertificateCallback = function (callback) {
        ensureCEP().registerInvalidCertificateCallback(callback);
    };

    _CSInterface.prototype.registerKeyEventsInterest = function (keyEventsInterest) {
        var interest = Array.isArray(keyEventsInterest) ? keyEventsInterest : [];
        ensureCEP().registerKeyEventsInterest(JSON.stringify(interest));
    };

    _CSInterface.prototype.setWindowTitle = function (title) {
        ensureCEP().invokeSync('setWindowTitle', title || '');
    };

    _CSInterface.prototype.getWindowTitle = function () {
        return ensureCEP().invokeSync('getWindowTitle', '');
    };

    _CSInterface.prototype.showDevTools = function () {
        ensureCEP().showDevTools();
    };

    _CSInterface.prototype.openURLInDefaultBrowser = function (url) {
        ensureCEP().openURLInDefaultBrowser(url);
    };

    _CSInterface.prototype.getApplicationID = function () {
        return ensureCEP().getCurrentApplicationId();
    };

    _CSInterface.prototype.getApplicationVersion = function () {
        return ensureCEP().getCurrentApplicationVersion();
    };

    _CSInterface.prototype.getCurrentApiVersion = function () {
        return safeJSONParse(ensureCEP().getCurrentApiVersion(), { major: 0, minor: 0, micro: 0 });
    };

    _CSInterface.prototype.getCurrentApiVersionString = function () {
        var version = this.getCurrentApiVersion();
        return [version.major, version.minor, version.micro].join('.');
    };

    _CSInterface.SystemPath = SystemPath;
    _CSInterface.THEME_COLOR_CHANGED_EVENT = 'com.adobe.csxs.events.ThemeColorChanged';
    _CSInterface.APPLICATION_ACTIVATED_EVENT = 'com.adobe.csxs.events.ApplicationActivated';
    _CSInterface.APPLICATION_DEACTIVATED_EVENT = 'com.adobe.csxs.events.ApplicationDeactivated';

    global.CSInterface = _CSInterface;
    global.CSEvent = CSEvent;
})(window);
