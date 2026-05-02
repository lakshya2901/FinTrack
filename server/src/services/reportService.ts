import { getAllClients } from "./clientService.js";
import { getAllPayments } from "./paymentService.js";
import { sendEmail } from "./emailService.js";
import { 
  addMonths, 
  parseISO, 
  format, 
  setDate, 
  isAfter, 
  differenceInDays, 
  startOfDay 
} from "date-fns";

const DUE_DAY = 28;

function getInstallmentMonthOffset(installmentNo: number, startsFromAgreementDate = false): number {
  return startsFromAgreementDate ? installmentNo - 1 : installmentNo;
}

function getRemittanceDate(
  agreementDate: string,
  installmentNo: number,
  startsFromAgreementDate = false
): Date {
  const base = parseISO(agreementDate);
  return addMonths(base, getInstallmentMonthOffset(installmentNo, startsFromAgreementDate));
}

function calculateDays(laterDate: Date | string, earlierDate: Date | string): number {
  const later = typeof laterDate === 'string' ? parseISO(laterDate) : laterDate;
  const earlier = typeof earlierDate === 'string' ? parseISO(earlierDate) : earlierDate;

  if (isAfter(later, earlier)) {
    return differenceInDays(later, earlier);
  }
  return 0;
}

export async function generateDailyReport() {
  console.log("📊 Generating daily installment report...");
  
  const clients = await getAllClients();
  const allPayments = await getAllPayments();
  
  const today = new Date();
  const todayStr = format(today, "yyyy-MM-dd");
  
  const reportData: any[] = [];
  
  for (const client of clients) {
    const clientPayments = allPayments.filter(p => p.client_id === client.id);
    
    // Simplified logic to find pending installments
    // We want to find if there's any installment due today or in the past that hasn't been fully paid
    
    const installmentAmount = client.installment_amount;
    const numInstallments = client.num_installments;
    const totalPayable = installmentAmount * numInstallments;
    
    const totalReceived = clientPayments.reduce((sum, p) => sum + p.received_amount, 0);
    const totalPending = Math.max(0, totalPayable - totalReceived);
    
    if (totalPending <= 0) continue; // Fully paid
    
    // Check if there's an installment due today or in the past
    let hasDueOrPending = false;
    let dueAmountToday = 0;
    
    for (let i = 1; i <= numInstallments; i++) {
      const remittanceDate = getRemittanceDate(
        client.agreement_date,
        i,
        client.installment_starts_from_agreement_date
      );
      
      const remittanceDateStr = format(remittanceDate, "yyyy-MM-dd");
      
      // If remittance date is today or in the past
      if (remittanceDateStr <= todayStr) {
        // Check if this specific installment is paid
        // This is a bit complex without the full schedule logic, but we can estimate:
        // If (i * installmentAmount) > totalReceived, then this installment (or previous ones) are pending
        if (i * installmentAmount > totalReceived) {
          hasDueOrPending = true;
          if (remittanceDateStr === todayStr) {
            dueAmountToday += installmentAmount;
          }
        }
      }
    }
    
    if (hasDueOrPending) {
      reportData.push({
        name: client.client_name,
        phone: client.mobile_number,
        vehicle: client.vehicle_no,
        installment: installmentAmount,
        totalPending: totalPending,
        isDueToday: dueAmountToday > 0
      });
    }
  }
  
  if (reportData.length === 0) {
    console.log("📅 No pending installments for today.");
    return;
  }
  
  // Sort: Due today first, then by name
  reportData.sort((a, b) => {
    if (a.isDueToday && !b.isDueToday) return -1;
    if (!a.isDueToday && b.isDueToday) return 1;
    return a.name.localeCompare(b.name);
  });
  
  await sendReportEmail(reportData);
}

async function sendReportEmail(data: any[]) {
  const recipient = process.env.REPORT_RECIPIENT;
  if (!recipient) {
    console.warn("⚠️ REPORT_RECIPIENT not configured. Email will not be sent.");
    return;
  }
  
  const today = format(new Date(), "dd/MM/yyyy");
  const subject = `FinTrack Daily Installment Report - ${today}`;
  
  let html = `
    <html>
    <head>
      <style>
        table { border-collapse: collapse; width: 100%; font-family: sans-serif; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f2f2f2; color: #333; }
        tr:nth-child(even) { background-color: #f9f9f9; }
        .due-today { background-color: #fff4e5 !important; font-weight: bold; }
        .header { margin-bottom: 20px; }
        .footer { margin-top: 20px; font-size: 12px; color: #777; }
      </style>
    </head>
    <body>
      <div class="header">
        <h2>Daily Installment Report</h2>
        <p>Date: ${today}</p>
      </div>
      <table>
        <thead>
          <tr>
            <th>Client Name</th>
            <th>Phone Number</th>
            <th>Vehicle Number</th>
            <th>Inst. Amount</th>
            <th>Total Pending</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
  `;
  
  for (const item of data) {
    const phoneDisplay = item.phone || '—';
    const phoneLink = item.phone ? `<a href="tel:${item.phone}" style="color: #0066cc; text-decoration: none;">${item.phone}</a>` : '—';
    
    html += `
      <tr class="${item.isDueToday ? 'due-today' : ''}">
        <td>${item.name}</td>
        <td>${phoneLink}</td>
        <td>${item.vehicle}</td>
        <td>₹${item.installment.toLocaleString('en-IN')}</td>
        <td>₹${item.totalPending.toLocaleString('en-IN')}</td>
        <td>${item.isDueToday ? '⚠️ DUE TODAY' : 'PENDING'}</td>
      </tr>
    `;
  }
  
  html += `
        </tbody>
      </table>
      <div class="footer">
        <p>This is an automated report from FinTrack.</p>
      </div>
    </body>
    </html>
  `;
  
  await sendEmail(recipient, subject, html);
}
