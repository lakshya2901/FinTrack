@REM @echo off
@REM setlocal enabledelayedexpansion

@REM :: ==========================================
@REM :: FinTrack Daily Database Backup Script
@REM :: ==========================================

@REM :: 1. Database Configuration
@REM set DB_USER=neondb_owner
@REM set DB_PASSWORD=npg_hu6rRLYZmjJ2
@REM set DB_NAME=neondb
@REM set DB_HOST=ep-misty-frog-an58s42v-pooler.c-6.us-east-1.aws.neon.tech
@REM set DB_PORT=5432

@REM :: 2. Paths
@REM :: Set the backup directory to Google Drive (G: Drive)
@REM set BACKUP_DIR=G:\My Drive\FinTrack_Backups
@REM set PG_DUMP_PATH="C:\Program Files\PostgreSQL\18\bin\pg_dump.exe"

@REM :: 3. Create backup directory if it doesn't exist
@REM if not exist "%BACKUP_DIR%" (
@REM     mkdir "%BACKUP_DIR%"
@REM     echo Created backup folder: %BACKUP_DIR%
@REM )

@REM :: 4. Generate Timestamp (YYYY-MM-DD)
@REM for /f "tokens=2 delims==" %%I in ('wmic os get localdatetime /value') do set datetime=%%I
@REM set BACKUP_DATE=%datetime:~0,4%-%datetime:~4,2%-%datetime:~6,2%
@REM set BACKUP_FILE=%BACKUP_DIR%\FinTrack_Backup_%BACKUP_DATE%.sql

@REM :: 5. Run Backup
@REM echo Backing up database [%DB_NAME%] to [%BACKUP_FILE%]...
@REM set PGPASSWORD=%DB_PASSWORD%
@REM %PG_DUMP_PATH% -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -F p -b -v -f "%BACKUP_FILE%" %DB_NAME%

@REM if %ERRORLEVEL% equ 0 (
@REM     echo.
@REM     echo SUCCESS: Backup completed successfully.
@REM     echo Saved to: %BACKUP_FILE%
@REM ) else (
@REM     echo.
@REM     echo ERROR: Backup failed. Please check if PostgreSQL services are running.
@REM     pause
@REM )

@REM :: 6. Optional: Delete backups older than 30 days
@REM :: forfiles /p "%BACKUP_DIR%" /s /m *.sql /d -30 /c "cmd /c del @path"

@REM endlocal
@REM exit /b %ERRORLEVEL%
