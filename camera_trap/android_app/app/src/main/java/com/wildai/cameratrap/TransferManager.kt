package com.wildai.cameratrap

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import java.io.File
import java.util.concurrent.TimeUnit

/**
 * Handles automatic image transfer over local Wi-Fi to the laptop receiver.
 * Manages the offline pending/ queue for resilient camera-trap operation.
 */
class TransferManager(private val context: Context) {

    private val tag = "TransferManager"

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .writeTimeout(15, TimeUnit.SECONDS)
        .readTimeout(15, TimeUnit.SECONDS)
        .build()

    // Local offline queue directory (Section 10)
    val pendingDir: File = File(context.filesDir, "pending").apply {
        if (!exists()) mkdirs()
    }

    /**
     * Upload an image to the laptop server (POST /upload).
     * If transfer fails, image is saved to pending/ queue.
     */
    suspend fun uploadImage(
        serverUrl: String,
        imageFile: File,
        filename: String,
        isRetry: Boolean = false
    ): Result<String> = withContext(Dispatchers.IO) {
        val endpoint = normalizeUrl(serverUrl) + "/upload"

        val requestBody = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart(
                "image",
                filename,
                imageFile.asRequestBody("image/jpeg".toMediaTypeOrNull())
            )
            .build()

        val request = Request.Builder()
            .url(endpoint)
            .post(requestBody)
            .build()

        try {
            client.newCall(request).execute().use { response ->
                if (response.isSuccessful) {
                    Log.i(tag, "Upload successful: $filename")
                    // If this was a retry from pending queue, delete from pending
                    if (isRetry && imageFile.exists()) {
                        imageFile.delete()
                    }
                    Result.success(filename)
                } else {
                    val msg = "Server returned ${response.code}"
                    Log.w(tag, "Upload failed ($filename): $msg")
                    if (!isRetry) saveToPendingQueue(imageFile, filename)
                    Result.failure(Exception(msg))
                }
            }
        } catch (e: Exception) {
            Log.e(tag, "Upload network error ($filename): ${e.message}")
            if (!isRetry) saveToPendingQueue(imageFile, filename)
            Result.failure(e)
        }
    }

    /**
     * Store failed image into local pending/ queue.
     */
    private fun saveToPendingQueue(sourceFile: File, filename: String) {
        try {
            val destFile = File(pendingDir, filename)
            if (sourceFile.exists()) {
                sourceFile.copyTo(destFile, overwrite = true)
                Log.i(tag, "Queued to offline pending: ${destFile.absolutePath}")
            }
        } catch (e: Exception) {
            Log.e(tag, "Failed to save to pending queue: ${e.message}")
        }
    }

    /**
     * Flushes all images from pending/ directory once Wi-Fi reconnects.
     */
    suspend fun flushPendingQueue(serverUrl: String, onUploaded: (String) -> Unit): Int = withContext(Dispatchers.IO) {
        val pendingFiles = pendingDir.listFiles { file ->
            file.isFile && file.extension.lowercase() in listOf("jpg", "jpeg", "png")
        }?.sortedBy { it.lastModified() } ?: emptyList()

        var successCount = 0
        for (file in pendingFiles) {
            val result = uploadImage(serverUrl, file, file.name, isRetry = true)
            if (result.isSuccess) {
                successCount++
                onUploaded(file.name)
            } else {
                // If connection failed again, stop flushing until next reconnection
                break
            }
        }
        successCount
    }

    fun getPendingCount(): Int {
        return pendingDir.listFiles()?.count { it.isFile } ?: 0
    }

    suspend fun checkHealth(serverUrl: String): Boolean = withContext(Dispatchers.IO) {
        val endpoint = normalizeUrl(serverUrl) + "/health"
        val request = Request.Builder()
            .url(endpoint)
            .get()
            .build()
        try {
            client.newCall(request).execute().use { it.isSuccessful }
        } catch (e: Exception) {
            false
        }
    }

    private fun normalizeUrl(url: String): String {
        var clean = url.trim()
        if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
            clean = "http://$clean"
        }
        return clean.trimEnd('/')
    }
}
