
import {
  Ticket,
  Users,
  Clock3,
  CheckCircle2,
  ArrowDown,
  Bell,
} from "lucide-react";

function About() {
  return (
    <main className="grid w-full grid-cols-1 items-center gap-16 px-6 py-20 sm:px-10 lg:grid-cols-2 lg:px-16">

      {/* Left: About Content */}
      <section className="max-w-xl">

        <p className="text-sm font-bold tracking-[0.2em] text-green-600">
          ABOUT QUEUELESS
        </p>

        <h1 className="mt-6 text-4xl font-extrabold leading-tight text-gray-900 sm:text-5xl">
          Making waiting a thing of the past.
        </h1>

        <p className="mt-9 text-lg leading-9 text-gray-600">
          QueueLess is a smart digital queue management platform
          designed to make waiting simpler and more convenient.
          We help people join queues, track their position and
          receive updates without standing in long physical lines.
        </p>

        <p className="mt-7 text-lg leading-9 text-gray-600">
          Our goal is simple: help people spend less time waiting
          and more time doing what matters.
        </p>

        <div className="mt-9 flex items-center gap-3 text-green-700">
          <CheckCircle2 size={23} />
          <span className="font-semibold">
            A smarter way to manage your time.
          </span>
        </div>

      </section>

      {/* Right: Queue Visual */}
      <section className="mx-auto w-full max-w-lg">

        <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-xl shadow-gray-200/60 sm:p-8">

          {/* Visual Header */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">
                Your digital queue
              </p>
              <h2 className="mt-6 text-2xl font-bold text-gray-900">
                Queue Overview
              </h2>
            </div>

            <div className="rounded-xl bg-green-50 p-3 text-green-600">
              <Ticket size={27} />
            </div>
          </div>

          {/* Token Card */}
          <div className="mt-8 rounded-2xl bg-green-600 p-6 text-white">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-green-100">
                YOUR TOKEN NUMBER
              </p>
              <Ticket size={23} />
            </div>

            <h3 className="mt-3 text-5xl font-extrabold">
              A024
            </h3>

            <div className="mt-5 flex items-center gap-2 text-sm text-green-100">
              <CheckCircle2 size={17} />
              Successfully joined the queue
            </div>
          </div>

          {/* Queue Information */}
          <div className="mt-7 grid grid-cols-2 gap-4">

            <div className="rounded-2xl bg-gray-50 p-5">
              <Users className="text-green-600" size={25} />
              <p className="mt-4 text-2xl font-bold text-gray-900">
                04
              </p>
              <p className="mt-1 text-sm text-gray-500">
                People ahead
              </p>
            </div>

            <div className="rounded-2xl bg-gray-50 p-5">
              <Clock3 className="text-green-600" size={25} />
              <p className="mt-4 text-2xl font-bold text-gray-900">
                12 min
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Estimated wait
              </p>
            </div>

          </div>

          {/* Queue Progress */}
          <div className="mt-7 rounded-2xl border border-gray-100 p-5">

            <div className="flex items-center justify-between">
              <p className="font-bold text-gray-900">
                Queue Progress
              </p>
              <span className="text-sm font-semibold text-green-600">
                In progress
              </span>
            </div>

            <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100">
              <div className="h-full w-[65%] rounded-full bg-green-500"></div>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-gray-500">
              <span>Joined</span>
              <span>Waiting</span>
              <span>Completed</span>
            </div>

          </div>

          {/* Notification */}
          <div className="mt-5 flex items-center gap-3 rounded-xl bg-green-50 p-4">
            <div className="rounded-lg bg-white p-2 text-green-600">
              <Bell size={21} />
            </div>

            <div className="flex-1">
              <p className="text-sm font-bold text-gray-900">
                Stay updated!
              </p>
              <p className="mt-1 text-xs text-gray-600">
                Get notified when your turn is approaching.
              </p>
            </div>

            <ArrowDown size={19} className="text-green-600" />
          </div>

        </div>

      </section>

    </main>
  );
}

export default About;
