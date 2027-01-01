
import { Link } from "react-router-dom";
import { ArrowRight, Clock3, Ticket, Bell } from "lucide-react";
import "./Home.css";

function Home() {
  return (
    <section className="home-hero">

      {/* Left Content */}
      <div className="home-copy">

        <span className="home-badge">
          <span className="home-badge-dot"></span>
          Smarter Queue Management
        </span>

        <h1 className="home-heading">
          Skip the wait.
          <span>Own your time.</span>
        </h1>

        <p className="home-description">
          Join queues digitally, track your position in real time and
          receive notifications when your turn arrives. Waiting has
          never been this simple.
        </p>

        {/* Buttons */}
        <div className="home-buttons">

          <Link to="/register" className="home-primary-button">
            Get Started
            <ArrowRight size={21} />
          </Link>

          <Link to="/features" className="home-secondary-button">
            Explore Features
          </Link>
        </div>
      </div>

      {/* Right Information Card */}
      <div className="home-card-wrapper">
        <div className="home-card">

          <div className="home-card-heading">
            <div>
              <p className="home-card-subtitle">
                The smarter way to wait
              </p>

              <h2>Your time matters.</h2>
            </div>

            <div className="home-clock-icon">
              <Clock3 size={30} />
            </div>
          </div>

          <div className="home-card-items">

            <div className="home-card-item">
              <div className="home-feature-icon">
                <Ticket size={27} />
              </div>

              <div>
                <h3>Digital Tokens</h3>
                <p>Join queues from anywhere.</p>
              </div>
            </div>

            <div className="home-card-item">
              <div className="home-feature-icon">
                <Clock3 size={27} />
              </div>

              <div>
                <h3>Live Tracking</h3>
                <p>Know your waiting time.</p>
              </div>
            </div>

            <div className="home-card-item">
              <div className="home-feature-icon">
                <Bell size={27} />
              </div>

              <div>
                <h3>Instant Updates</h3>
                <p>Never miss your turn.</p>
              </div>
            </div>

          </div>
        </div>
      </div>

    </section>
  );
}

export default Home;
