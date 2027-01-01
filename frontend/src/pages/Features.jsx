
import {
  Ticket,
  Clock3,
  Bell,
  Smartphone,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

const features = [
  {
    icon: Ticket,
    title: "Digital Token System",
    desc: "Join queues digitally and receive your unique token without standing in physical lines.",
  },
  {
    icon: Clock3,
    title: "Live Queue Tracking",
    desc: "Track your position in the queue and know how many people are ahead of you.",
  },
  {
    icon: Bell,
    title: "Smart Notifications",
    desc: "Get notified when your turn is approaching so you never miss your opportunity.",
  },
  {
    icon: TrendingUp,
    title: "Estimated Waiting Time",
    desc: "Plan your time better with estimated waiting times and queue progress updates.",
  },
  {
    icon: Smartphone,
    title: "Access Anywhere",
    desc: "Access the QueueLess platform conveniently from your phone or computer.",
  },
  {
    icon: ShieldCheck,
    title: "Secure Experience",
    desc: "Enjoy a reliable and organised queue management experience.",
  },
];

function Features() {
  return (
    <main className="w-full px-6 pt-28 pb-20 sm:px-10 lg:px-16">

      {/* Centered Features Heading */}
      <section className="flex w-full flex-col items-center text-center">

        <h1 className="mt-6 w-full text-center text-4xl font-extrabold leading-tight tracking-tight text-gray-900 sm:text-5xl">
          Everything you need, without the wait.
        </h1>

        <p className="mx-auto mt-7 max-w-2xl text-center text-lg leading-8 text-gray-500">
          Discover smarter ways to manage your time and queues.
          QueueLess makes waiting simpler, faster and more convenient.
        </p>

      </section>

      {/* Feature Cards */}
      <section className="mt-20 grid w-full grid-cols-1 gap-8 sm:grid-cols-3 xl:grid-cols-4">

        {features.map(({ icon: Icon, title, desc }) => (
          <article
            key={title}
            className="flex h-full min-h-[230px] flex-col rounded-2xl border border-gray-100 bg-white p-9 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-green-100 hover:shadow-xl"
          >

            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-green-50 text-green-600">
              <Icon size={27} />
            </div>

            <h2 className="mt-7 text-xl font-bold text-gray-900">
              {title}
            </h2>

            <p className="mt-4 leading-7 text-gray-500">
              {desc}
            </p>

          </article>
        ))}

      </section>

    </main>
  );
}

export default Features;
