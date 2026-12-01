import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="ck-footer">
      <div className="ck-container">
        <div className="ck-footer-grid">
          <div>
            <div className="ck-footer-brand">CampusKit</div>
            <div className="ck-footer-tagline">Buy Less. Rent More. Study Better.</div>
            <p className="ck-footer-desc">
              The centralized university marketplace where students buy daily supplies, rent high-cost academic equipment, order printing &amp; food, and save on study bundles.
            </p>
          </div>

          <div>
            <div className="ck-footer-heading">Marketplace</div>
            <ul className="ck-footer-links">
              <li><Link to="/buy">Buy Products</Link></li>
              <li><Link to="/rent">Rent Equipment</Link></li>
              <li><Link to="/services">Printing &amp; Food</Link></li>
              <li><Link to="/bundles">Student Bundles</Link></li>
            </ul>
          </div>

          <div>
            <div className="ck-footer-heading">Platform</div>
            <ul className="ck-footer-links">
              <li><Link to="/about">About CampusKit</Link></li>
              <li><Link to="/dashboard/student">Student Dashboard</Link></li>
              <li><Link to="/dashboard/vendor">Vendor Portal</Link></li>
              <li><Link to="/auth">Sign In / Register</Link></li>
            </ul>
          </div>

          <div>
            <div className="ck-footer-heading">Campus Support</div>
            <ul className="ck-footer-links">
              <li><Link to="/dashboard/student?tab=support">Help &amp; Support Tickets</Link></li>
              <li><Link to="/rent">Rental Deposit Policy</Link></li>
              <li><Link to="/services">Print Studio Guidelines</Link></li>
            </ul>
          </div>
        </div>

        <div className="ck-footer-bottom">
          <span>© {new Date().getFullYear()} CampusKit. Built for university students.</span>
          <span>Cash on Pickup · Cash on Delivery · Verified Campus Vendors</span>
        </div>
      </div>
    </footer>
  );
}
