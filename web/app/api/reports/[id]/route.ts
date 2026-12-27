import { currentUser } from '@/lib/server/auth';
import { deleteReport } from '@/lib/server/reports';
import { fromThisSite } from '@/lib/server/same-origin';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!fromThisSite(request)) return Response.json({ message: 'Open Mohar and delete from there.' }, { status: 403 });
  const user = await currentUser();
  if (!user) return Response.json({ message: 'Sign in first.' }, { status: 401 });
  const deleted = await deleteReport(user.id, (await params).id);
  return deleted ? new Response(null, { status: 204 }) : Response.json({ message: 'This report is already gone.' }, { status: 404 });
}
