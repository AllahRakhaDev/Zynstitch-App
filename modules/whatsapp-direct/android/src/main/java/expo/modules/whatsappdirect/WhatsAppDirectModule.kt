package expo.modules.whatsappdirect

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class WhatsAppNotInstalledException : CodedException("WhatsApp is not installed")

class WhatsAppInvalidFileException(message: String) : CodedException(message)

/**
 * Opens WhatsApp straight in one customer's chat with an image attached, so
 * the user only taps Send. Uses the `jid` extra that WhatsApp reads on
 * Android; there is no equivalent on iOS (the app uses the share sheet there).
 */
class WhatsAppDirectModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("WhatsAppDirect")

    /** Package of the installed WhatsApp (normal first, then Business), or null. */
    Function("installedPackage") {
      return@Function whatsAppPackage()
    }

    /** `fileUrl`: a `file://` image in the app's cache `slips/` folder. `phone`: international digits, e.g. 923001234567. */
    AsyncFunction("sendImage") { fileUrl: String, phone: String ->
      val packageName = whatsAppPackage() ?: throw WhatsAppNotInstalledException()
      val path = Uri.parse(fileUrl).path ?: throw WhatsAppInvalidFileException("Missing file path")
      val file = File(path)
      if (!file.exists()) throw WhatsAppInvalidFileException("File not found")
      val digits = phone.filter { it.isDigit() }
      if (digits.length < 10) throw WhatsAppInvalidFileException("Invalid phone number")

      val uri = FileProvider.getUriForFile(context, context.packageName + ".WhatsAppDirectFileProvider", file)
      val intent = Intent(Intent.ACTION_SEND).apply {
        type = "image/jpeg"
        setPackage(packageName)
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra("jid", "$digits@s.whatsapp.net")
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      context.grantUriPermission(packageName, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
      appContext.throwingActivity.startActivity(intent)
      return@AsyncFunction packageName
    }
  }

  private fun whatsAppPackage(): String? =
    listOf("com.whatsapp", "com.whatsapp.w4b").firstOrNull { isInstalled(it) }

  private fun isInstalled(packageName: String): Boolean =
    try {
      @Suppress("DEPRECATION")
      context.packageManager.getPackageInfo(packageName, 0)
      true
    } catch (e: PackageManager.NameNotFoundException) {
      false
    }
}
