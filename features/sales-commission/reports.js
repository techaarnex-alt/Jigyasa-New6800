export const money = cents => new Intl.NumberFormat("en-IN",{ style:"currency",currency:"INR" }).format((cents || 0)/100);
export const percent = rate => rate == null ? "Inherited" : (rate/100).toLocaleString("en-IN",{ maximumFractionDigits:2 })+"%";
const currency = cents => (cents || 0)/100;
export const dateISO = (value = new Date()) => new Intl.DateTimeFormat("sv-SE",{ timeZone:"Asia/Kolkata" }).format(value);
const addDay = (iso,days) => new Date(Date.parse(iso+"T12:00:00Z")+days*86400000).toISOString().slice(0,10);
export function range(period, from, to, today = dateISO()) {
  const year = Number(today.slice(0,4)), month = Number(today.slice(5,7)), start = today.slice(0,7)+"-01";
  const fields = {
    today:[today,today], yesterday:[addDay(today,-1),addDay(today,-1)],
    week:[addDay(today,-((new Date(today+"T12:00:00Z").getUTCDay()+6)%7)),today],
    month:[start,today], last:[addDay(start,-1).slice(0,7)+"-01",addDay(start,-1)],
    fiscal:[(month>=4 ? year : year-1)+"-04-01",today],
    custom:[from || "",to || ""]
  };
  return fields[period] || ["",""];
}
export const reportTypes = {
  sales:"Partner-wise Sales Report", commission:"Partner-wise Commission Report", monthly:"Monthly Sales Report",
  projects:"Project-wise Sales Report", pending:"Pending Commission Report", paid:"Paid Commission Report",
  ledger:"Partner Ledger Statement", payments:"Commission Payment History", top:"Top Performing Partners Report"
};
export const saleDate = sale => sale.soldDate || sale.bookedDate || sale.createdAt?.slice(0,10) || "";
export function filterSales(data, filters) {
  const [from,to] = range(filters.period,filters.from,filters.to);
  const contains = (value, query) => !query || String(value || "").toLowerCase().includes(query.toLowerCase().trim());
  const within = date => (!from || date>=from) && (!to || date<=to);
  const sales = data.assignments.filter(sale => (!filters.agent || sale.agentId===filters.agent) &&
    contains(sale.project,filters.project) && contains(sale.plotNumber,filters.plot) &&
    (!filters.status || sale.status===filters.status));
  const allAssignments=new Map(data.assignments.map(sale=>[sale.id,sale]));
  const payments = data.payments.filter(payment=>{
    const sale=allAssignments.get(payment.assignmentId);
    return (!filters.agent || payment.agentId===filters.agent) &&
      contains(payment.project || sale?.project,filters.project) && contains(payment.plotNumber || sale?.plotNumber,filters.plot) &&
      (!filters.status || (sale?.agentId===payment.agentId && sale.status===filters.status)) &&
      within(payment.date) && (!filters.method || payment.method===filters.method);
  });
  const paidIds = new Set(payments.map(payment=>payment.assignmentId));
  return { sales:sales.filter(sale=>within(saleDate(sale)) && (!filters.method || paidIds.has(sale.id))), payments };
}

export function summarize(sales) {
  const result={ booked:0,totalBooked:0,sold:0,cancelled:0,revenue:0,received:0,generated:0,paid:0,pending:0,recovery:0 };
  for (const sale of sales) {
    if (sale.status==="Cancelled") result.cancelled++;
    else {
      if (sale.bookedDate || sale.saleStatus==="Booked") result.totalBooked++;
      if (sale.saleStatus==="Sold") { result.sold++; result.revenue+=sale.net; }
      if (sale.saleStatus==="Booked") result.booked++;
      result.received+=sale.received;
      if (sale.status!=="Rejected") result.generated+=sale.earned;
    }
    result.paid+=sale.paid;
    result.pending+=sale.pending;
    result.recovery+=sale.recovery;
  }
  return result;
}

export function rollup(sales, name) {
  const groups = new Map();
  for (const sale of sales) {
    const key = name(sale) || "Unspecified";
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(sale);
  }
  return [...groups].map(([label,rows])=>({ label,...summarize(rows) }));
}

export function makeReport(data, filters, type) {
  const { sales,payments } = filterSales(data,filters);
  const paymentAgent = payment => data.agents.find(agent=>agent.id===payment.agentId)?.name || payment.agentId;
  let columns, rows;
  if (["payments","ledger"].includes(type)) {
    const source = new Map(data.assignments.map(sale=>[sale.id,sale]));
    if (type==="ledger") {
      const paid = payments.map(payment=>{ const sale=source.get(payment.assignmentId);return [
        payment.date,paymentAgent(payment),payment.amount<0?"Payment reversed":"Commission payment",
        payment.project || sale?.project,payment.plotNumber || sale?.plotNumber,
        0,currency(payment.amount),payment.reference || payment.id
      ]; });
      const [from,to] = range(filters.period,filters.from,filters.to);
      const approved = filterSales(data,{ ...filters, period:"", from:"", to:"" }).sales
        .filter(sale=>sale.approval && (!from || sale.approval.at.slice(0,10)>=from) && (!to || sale.approval.at.slice(0,10)<=to))
        .map(sale=>[sale.approval.at.slice(0,10),sale.agentName,"Commission approved",sale.project,sale.plotNumber,currency(sale.earned),0,sale.id]);
      columns=["Date","Partner","Entry","Project","Plot","Approved (₹)","Paid (₹)","Reference"];
      rows=[...approved,...paid].sort((a,b)=>a[0].localeCompare(b[0]));
    } else {
      columns=["Date","Partner","Project","Plot","Method","Reference","Gross settled (₹)","TDS (₹)","Deductions (₹)","Net paid (₹)","Recorded by"];
      rows=payments.map(payment=>{ const sale=source.get(payment.assignmentId);return [
        payment.date,paymentAgent(payment),payment.project || sale?.project,payment.plotNumber || sale?.plotNumber,
        payment.method,payment.reference || payment.id,currency(payment.amount),currency(payment.tds),currency(payment.deduction),currency(payment.netAmount ?? payment.amount),payment.by
      ]; });
    }
  } else if (["monthly","projects","top","sales","commission"].includes(type)) {
    const group = type==="monthly" ? row=>saleDate(row).slice(0,7) : type==="projects" ? row=>row.project : row=>row.agentName+" ("+row.agentId+")";
    const totals=rollup(sales,group);
    if (type==="top") totals.sort((a,b)=>b.revenue-a.revenue || b.sold-a.sold);
    if (type==="monthly") totals.sort((a,b)=>a.label.localeCompare(b.label));
    if (type==="commission") {
      columns=["Partner","Approved and pending commission (₹)","Paid (₹)","Pending (₹)","Recoverable (₹)"];
      rows=totals.map(item=>[item.label,currency(item.generated),currency(item.paid),currency(item.pending),currency(item.recovery)]);
    } else {
      columns=[type==="monthly"?"Month":type==="projects"?"Project":"Partner","Current bookings","Sold","Cancelled","Sales (₹)","Commission (₹)","Paid (₹)","Pending (₹)"];
      rows=totals.map(item=>[item.label,item.booked,item.sold,item.cancelled,currency(item.revenue),currency(item.generated),currency(item.paid),currency(item.pending)]);
    }
  } else if (type==="paid") {
    const sources=new Map(data.assignments.map(sale=>[sale.id,sale])), totals=new Map();
    for (const payment of payments) {
      const key=JSON.stringify([payment.assignmentId,payment.agentId]);
      const item=totals.get(key)||{ payment,total:0 };
      item.total+=payment.amount;
      totals.set(key,item);
    }
    columns=["Partner","Project","Plot","Commission status","Net paid in period (₹)","Pending (₹)"];
    rows=Array.from(totals.values(),({payment,total})=>{
      const sale=sources.get(payment.assignmentId), current=sale?.agentId===payment.agentId;
      return [paymentAgent(payment),payment.project || sale?.project,payment.plotNumber || sale?.plotNumber,
        current?sale.status:"Reassigned",currency(total),currency(current?sale.pending:0)];
    });
  } else {
    columns=["Date","Partner","Project","Plot","Status","Rate","Commission (₹)","Paid (₹)","Pending (₹)","Recoverable (₹)"];
    rows=sales.filter(sale=>sale.pending>0)
      .map(sale=>[saleDate(sale),sale.agentName,sale.project,sale.plotNumber,sale.status,percent(sale.rate),currency(sale.earned),currency(sale.paid),currency(sale.pending),currency(sale.recovery)]);
  }
  return { title:reportTypes[type], columns, rows };
}
