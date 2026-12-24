# Keep kotlinx.serialization models and Retrofit interfaces
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class com.barbergo.app.data.remote.** { *; }
