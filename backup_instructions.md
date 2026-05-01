# How to Set Up Daily Database Backups

To ensure your data is safe, follow these steps to schedule the `backup_db.bat` script to run automatically every day.

## 1. Test the Script
First, double-click `backup_db.bat` in your project folder.
- It should create a folder called `FinTrack_Backups` on your **Google Drive** (G:).
- Inside that folder, you should see a file like `FinTrack_Backup_2024-05-01.sql`.

## 2. Schedule Daily Backups (Windows Task Scheduler)
1. Press the **Windows Key** and type **"Task Scheduler"**, then press Enter.
2. On the right sidebar, click **"Create Basic Task..."**.
3. **Name**: Type `FinTrack Daily Backup`. Click **Next**.
4. **Trigger**: Select `Daily`. Click **Next**.
5. **Daily**: Set the time you want the backup to run (e.g., 10:00 PM). Click **Next**.
6. **Action**: Select `Start a program`. Click **Next**.
7. **Program/script**: Click **Browse** and select the `backup_db.bat` file in your project folder:
   `D:\project-bolt-sb1-czb9w769\project\backup_db.bat`
8. **Start in (optional)**: Copy the folder path where the script is located:
   `D:\project-bolt-sb1-czb9w769\project`
9. Click **Next**, then click **Finish**.

## 3. Important Notes
- **Power**: Make sure your computer is turned on at the scheduled time.
- **Storage**: The script saves files to your **Google Drive (G:\My Drive)**. If you want to delete old backups automatically, you can uncomment the last line in `backup_db.bat`.
- **Database**: The script assumes your database password is `ankit@1234` as found in your `.env` file.
