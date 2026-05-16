import { redirect } from 'next/navigation';

export default function ConsultRedirect({ params }: { params: { id: string } }) {
    redirect(`/doctor/soap/${params.id}`);
}
