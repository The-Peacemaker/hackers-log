import Dashboard from '@/components/Dashboard';
import { getAllPosts, getAllLogs, getProjects } from '@/lib/markdown';

export const revalidate = 3600;

export default async function Home() {
  const posts = await getAllPosts();
  const logs = await getAllLogs();
  const projects = getProjects();
  const categories = ['All', ...Array.from(new Set(posts.flatMap(p => p.categories)))];

  return (
    <Dashboard
      posts={posts}
      logs={logs}
      categories={categories}
      projects={projects}
    />
  );
}
