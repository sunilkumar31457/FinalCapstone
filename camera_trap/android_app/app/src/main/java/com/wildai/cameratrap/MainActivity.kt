package com.wildai.cameratrap

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.widget.ArrayAdapter
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.wildai.cameratrap.databinding.ActivityMainBinding
import kotlinx.coroutines.*
import java.io.File

/**
 * WildAI Sentinel — Camera Trap Mobile Controller
 * Coordinates interval photo captures, Wi-Fi transfer to the laptop,
 * and offline queueing for 100% resilient wildlife monitoring.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var cameraManager: CameraManager
    private lateinit var transferManager: TransferManager
    private lateinit var networkMonitor: NetworkMonitor

    private var isTrapRunning = false
    private var captureJob: Job? = null
    private var heartbeatJob: Job? = null

    private var imagesCapturedCount = 0
    private var imagesSentCount = 0
    private var imagesFailedCount = 0

    // Interval options (Section 3)
    private val intervalOptions = listOf(
        Pair("1 second", 1L),
        Pair("5 seconds", 5L),
        Pair("10 seconds", 10L),
        Pair("30 seconds", 30L),
        Pair("1 minute", 60L),
        Pair("5 minutes", 300L)
    )

    private val cameraPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        if (isGranted) {
            initCamera()
        } else {
            Toast.makeText(this, "Camera permission is required for Camera-Trap", Toast.LENGTH_LONG).show()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        transferManager = TransferManager(this)
        cameraManager = CameraManager(this, this, binding.viewFinder)

        setupUI()
        setupNetworkMonitor()
        checkPermissionsAndStart()
    }

    private fun setupUI() {
        // Setup Interval Spinner
        val adapter = ArrayAdapter(
            this,
            android.R.layout.simple_spinner_dropdown_item,
            intervalOptions.map { it.first }
        )
        binding.spInterval.adapter = adapter
        binding.spInterval.setSelection(1) // Default to 5 seconds

        // Start / Stop Buttons
        binding.btnStartTrap.setOnClickListener { startCameraTrap() }
        binding.btnStopTrap.setOnClickListener { stopCameraTrap() }

        // Start background heartbeat polling to track connection
        startHeartbeat()
    }

    private fun checkPermissionsAndStart() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
            == PackageManager.PERMISSION_GRANTED
        ) {
            initCamera()
        } else {
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    private fun initCamera() {
        cameraManager.startCamera {
            binding.tvOverlayStatus.text = "READY"
        }
    }

    private fun setupNetworkMonitor() {
        networkMonitor = NetworkMonitor(this) { isConnected ->
            lifecycleScope.launch(Dispatchers.Main) {
                updateConnectionStatus(isConnected)
                if (isConnected) {
                    // Flush pending queue automatically upon reconnection (Section 10 & 19)
                    flushPendingQueue()
                }
            }
        }
        networkMonitor.startMonitoring()
    }

    private fun updateConnectionStatus(isConnected: Boolean) {
        if (isConnected) {
            binding.tvConnectionStatus.text = getString(R.string.status_connected)
            binding.tvConnectionStatus.setTextColor(ContextCompat.getColor(this, R.color.accent_green))
        } else {
            binding.tvConnectionStatus.text = getString(R.string.status_disconnected)
            binding.tvConnectionStatus.setTextColor(ContextCompat.getColor(this, R.color.danger_red))
        }
    }

    private fun startHeartbeat() {
        heartbeatJob?.cancel()
        heartbeatJob = lifecycleScope.launch {
            while (isActive) {
                val serverIp = binding.etLaptopIp.text.toString().trim()
                if (serverIp.isNotEmpty()) {
                    val healthy = transferManager.checkHealth(serverIp)
                    updateConnectionStatus(healthy)
                }
                delay(3000)
            }
        }
    }

    private fun getSelectedIntervalMillis(): Long {
        val index = binding.spInterval.selectedItemPosition
        val seconds = intervalOptions.getOrNull(index)?.second ?: 5L
        return seconds * 1000L
    }

    private fun startCameraTrap() {
        val serverUrl = binding.etLaptopIp.text.toString().trim()
        if (serverUrl.isEmpty()) {
            Toast.makeText(this, "Please enter your laptop IP and Port (e.g. 192.168.1.105:8000)", Toast.LENGTH_SHORT).show()
            return
        }

        isTrapRunning = true
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        binding.btnStartTrap.visibility = View.GONE
        binding.btnStopTrap.visibility = View.VISIBLE
        binding.spInterval.isEnabled = false
        binding.etLaptopIp.isEnabled = false
        binding.tvOverlayStatus.text = "ARMED"
        binding.tvOverlayStatus.setTextColor(ContextCompat.getColor(this, R.color.danger_red))

        val interval = getSelectedIntervalMillis()

        captureJob?.cancel()
        captureJob = lifecycleScope.launch {
            while (isActive && isTrapRunning) {
                captureAndSend(serverUrl)
                delay(interval)
            }
        }
    }

    private fun stopCameraTrap() {
        isTrapRunning = false
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        captureJob?.cancel()
        captureJob = null

        binding.btnStartTrap.visibility = View.VISIBLE
        binding.btnStopTrap.visibility = View.GONE
        binding.spInterval.isEnabled = true
        binding.etLaptopIp.isEnabled = true
        binding.tvOverlayStatus.text = "STANDBY"
        binding.tvOverlayStatus.setTextColor(ContextCompat.getColor(this, R.color.accent_light))
        binding.tvStatusMessage.text = "Stopped"
    }

    private fun captureAndSend(serverUrl: String) {
        cameraManager.capturePhoto(
            onSuccess = { photoFile, filename ->
                lifecycleScope.launch(Dispatchers.Main) {
                    imagesCapturedCount++
                    binding.tvCapturedCount.text = "Images Captured: $imagesCapturedCount"
                    triggerShutterFlash()

                    // Upload in background coroutine without blocking camera
                    uploadPhoto(serverUrl, photoFile, filename)
                }
            },
            onError = { exc ->
                lifecycleScope.launch(Dispatchers.Main) {
                    binding.tvStatusMessage.text = "Capture error: ${exc.message}"
                }
            }
        )
    }

    private fun uploadPhoto(serverUrl: String, photoFile: File, filename: String) {
        binding.tvStatusMessage.text = "Sending $filename..."

        lifecycleScope.launch {
            val result = transferManager.uploadImage(serverUrl, photoFile, filename)
            if (result.isSuccess) {
                imagesSentCount++
                binding.tvSentCount.text = "Images Sent:     $imagesSentCount"
                binding.tvLastTransfer.text = filename
                binding.tvStatusMessage.text = "✅ Transferred"
                // Clean up temporary cache file
                if (photoFile.exists()) photoFile.delete()
            } else {
                imagesFailedCount = transferManager.getPendingCount()
                binding.tvFailedCount.text = "Failed/Queue:    $imagesFailedCount"
                binding.tvStatusMessage.text = "⚠️ Queued to offline pending"
            }
        }
    }

    private fun flushPendingQueue() {
        val serverUrl = binding.etLaptopIp.text.toString().trim()
        if (serverUrl.isEmpty()) return

        lifecycleScope.launch {
            val count = transferManager.flushPendingQueue(serverUrl) { uploadedName ->
                imagesSentCount++
                imagesFailedCount = transferManager.getPendingCount()
                binding.tvSentCount.text = "Images Sent:     $imagesSentCount"
                binding.tvFailedCount.text = "Failed/Queue:    $imagesFailedCount"
                binding.tvLastTransfer.text = uploadedName
            }
            if (count > 0) {
                binding.tvStatusMessage.text = "✅ Flushed $count queued images to laptop"
            }
        }
    }

    private fun triggerShutterFlash() {
        binding.shutterFlash.visibility = View.VISIBLE
        binding.shutterFlash.postDelayed({
            binding.shutterFlash.visibility = View.GONE
        }, 80)
    }

    override fun onDestroy() {
        super.onDestroy()
        stopCameraTrap()
        heartbeatJob?.cancel()
        networkMonitor.stopMonitoring()
        cameraManager.shutdown()
    }
}
