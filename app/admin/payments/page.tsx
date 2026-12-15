import { AdminPayments } from '@/components/admin-payments'
import { AdminFundRequests } from '@/components/admin-fund-requests'

export default function AdminPaymentsPage() {
  return <><AdminPayments /><div className="admin-page admin-funding-review-page"><AdminFundRequests /></div></>
}
