// NativeCompassPlugin.swift
// Husn / Sahih Al-Adhkar
//
// The Qibla compass from iOS itself: CoreLocation's heading (true north when location is allowed,
// magnetic otherwise) and CoreMotion's tilt. Unlike the web DeviceOrientation API this needs no
// "motion and orientation" prompt and no tap, so the compass simply comes up when the page opens.
// JS: window.Capacitor.Plugins.NativeCompass (see src/lib/compass.ts).

import Foundation
import Capacitor
import CoreLocation
import CoreMotion

@objc(NativeCompassPlugin)
public class NativeCompassPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    public let identifier = "NativeCompassPlugin"
    public let jsName = "NativeCompass"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
    ]

    private var manager: CLLocationManager?
    private let motion = CMMotionManager()
    private var beta: Double?
    private var gamma: Double?

    @objc func start(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard CLLocationManager.headingAvailable() else {
                call.reject("No compass on this device")
                return
            }
            if self.manager == nil {
                let m = CLLocationManager()
                m.delegate = self
                m.headingFilter = 0.5
                m.headingOrientation = .portrait
                self.manager = m
            }
            self.manager?.startUpdatingHeading()
            if self.motion.isDeviceMotionAvailable && !self.motion.isDeviceMotionActive {
                self.motion.deviceMotionUpdateInterval = 1.0 / 30.0
                self.motion.startDeviceMotionUpdates(to: .main) { [weak self] data, _ in
                    guard let a = data?.attitude else { return }
                    self?.beta = a.pitch * 180 / .pi
                    self?.gamma = a.roll * 180 / .pi
                }
            }
            call.resolve()
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.manager?.stopUpdatingHeading()
            if self.motion.isDeviceMotionActive { self.motion.stopDeviceMotionUpdates() }
            call.resolve()
        }
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateHeading newHeading: CLHeading) {
        let heading = newHeading.trueHeading >= 0 ? newHeading.trueHeading : newHeading.magneticHeading
        var data: [String: Any] = ["heading": heading, "accuracy": newHeading.headingAccuracy]
        if let b = beta { data["beta"] = b }
        if let g = gamma { data["gamma"] = g }
        notifyListeners("heading", data: data)
    }

    // Let iOS show its own figure-eight calibration when the reading is poor.
    public func locationManagerShouldDisplayHeadingCalibration(_ manager: CLLocationManager) -> Bool {
        return true
    }
}
