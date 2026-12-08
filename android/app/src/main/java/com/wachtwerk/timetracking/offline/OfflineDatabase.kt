package com.wachtwerk.timetracking.offline

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Update

@Entity(tableName = "pending_operations")
data class PendingOperation(
    @PrimaryKey val operationId: String,
    val payloadJson: String,
    val status: String = "pending",
    val createdAt: Long,
    val lastAttemptAt: Long? = null,
    val errorCode: String? = null
)

@Dao
interface PendingOperationDao {
    @androidx.room.Insert(onConflict = androidx.room.OnConflictStrategy.REPLACE)
    suspend fun insert(operation: PendingOperation)

    @Update
    suspend fun update(operation: PendingOperation)

    @Query("SELECT * FROM pending_operations WHERE status IN ('pending','conflict') ORDER BY createdAt")
    suspend fun pending(): List<PendingOperation>

    @Query("DELETE FROM pending_operations WHERE operationId = :operationId")
    suspend fun delete(operationId: String)

    @Query("SELECT COUNT(*) FROM pending_operations")
    suspend fun count(): Int
}

@Database(entities = [PendingOperation::class], version = 1, exportSchema = false)
abstract class OfflineDatabase : RoomDatabase() {
    abstract fun pendingOperations(): PendingOperationDao

    companion object {
        @Volatile
        private var instance: OfflineDatabase? = null

        fun get(context: Context): OfflineDatabase =
            instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(
                    context.applicationContext,
                    OfflineDatabase::class.java,
                    "wachtwerk-time-tracking.db"
                ).build().also { instance = it }
            }
    }
}
