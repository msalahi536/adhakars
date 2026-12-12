// MainViewController.swift
// Husn / Sahih Al-Adhkar
//
// Capacitor 6+ only loads plugins that come from npm packages on its own. Plugins written inside this
// app target (adhan notifications, widgets, the native Qibla compass) have to be registered here,
// or JavaScript never sees them: e.g. without NativeCompass the Qibla page falls back to the web
// compass, which iOS only allows after a tap.

import UIKit
import Capacitor

class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(AdhanPlugin())
        bridge?.registerPluginInstance(AdhkarWidgetsPlugin())
        bridge?.registerPluginInstance(NativeCompassPlugin())
    }
}
