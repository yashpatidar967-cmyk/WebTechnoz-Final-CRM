import React from 'react';

/**
 * Custom Vector SVG Brand Logos Grid for "Our Partners Trust Us"
 */
export const PartnerLogosGrid: React.FC = () => {
  const partners = [
    {
      name: 'ATRINA',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 185 46" className="h-9 w-auto max-w-full" fill="none">
          <defs>
            <linearGradient id="atrinaCyan" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#00B4F0" />
              <stop offset="100%" stopColor="#0077B6" />
            </linearGradient>
            <linearGradient id="atrinaBlue" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1D4ED8" />
              <stop offset="100%" stopColor="#3B82F6" />
            </linearGradient>
          </defs>
          <rect x="16" y="6" width="12" height="24" rx="6" transform="rotate(42 16 6)" fill="url(#atrinaCyan)" />
          <rect x="12" y="13" width="12" height="25" rx="6" transform="rotate(-42 12 13)" fill="url(#atrinaBlue)" />
          <circle cx="21" cy="36" r="5.5" fill="#5B21B6" />
          <text x="45" y="32" fill="#111827" fontFamily="Inter, system-ui, sans-serif" fontWeight="700" fontSize="24" letterSpacing="3">
            ATRINA
          </text>
        </svg>
      ),
    },
    {
      name: 'enreap',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 185 52" className="h-9 w-auto max-w-full" fill="none">
          <path d="M128 4C131 3 135 9 138 16C140 21 142 24 142 24C138 25 133 22 129 15C126 10 125 5 128 4Z" fill="#065F46" />
          <path d="M156 12C159 14 159 19 154 22C150 25 147 28 146 30C144 26 145 19 149 14C152 11 154 10 156 12Z" fill="#2DD4BF" />
          <path d="M119 37C117 33 122 28 130 24C135 22 139 20 140 20C141 25 138 32 130 37C124 40 120 40 119 37Z" fill="#2DD4BF" />
          <path d="M150 38C148 40 145 38 143 33C141 29 139 27 137 26C140 23 145 24 149 29C151 33 152 36 150 38Z" fill="#065F46" />
          <text x="16" y="43" fill="#065F46" fontFamily="Inter, system-ui, sans-serif" fontWeight="700" fontSize="31" letterSpacing="-0.5">
            enreap
          </text>
        </svg>
      ),
    },
    {
      name: 'AGRIZO INDIA',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 215 50" className="h-9 w-auto max-w-full" fill="none">
          <circle cx="23" cy="25" r="19" stroke="#4D9B36" strokeWidth="2" fill="#ECFDF5" />
          <circle cx="23" cy="25" r="15.5" fill="#3B8726" />
          <path d="M23 12C26 15 26 20 23 23C20 20 20 15 23 12Z" fill="#FACC15" />
          <path d="M16 20C20 21 22 24 22 27C18 26 16 23 16 20Z" fill="#FACC15" />
          <path d="M30 20C26 21 24 24 24 27C28 26 30 23 30 20Z" fill="#FACC15" />
          <path d="M16 27C20 28 22 31 22 34C18 33 16 30 16 27Z" fill="#FACC15" />
          <path d="M30 27C26 28 24 31 24 34C28 33 30 30 30 27Z" fill="#FACC15" />
          <text x="48" y="25" fill="#1F2937" fontFamily="Georgia, serif" fontWeight="700" fontSize="19" letterSpacing="0.8">
            AGRIZO INDIA
          </text>
          <text x="52" y="38" fill="#374151" fontFamily="Inter, system-ui, sans-serif" fontWeight="600" fontSize="7.8" letterSpacing="0.3">
            Evolving Agriculture Improving Lives
          </text>
        </svg>
      ),
    },
    {
      name: 'BATRA ASSOCIATES',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 220 54" className="h-9 w-auto max-w-full" fill="none">
          <circle cx="26" cy="27" r="22" fill="#061D3A" stroke="#D4A437" strokeWidth="2.2" />
          <circle cx="26" cy="27" r="19.5" stroke="#D4A437" strokeWidth="0.6" />
          <line x1="26" y1="8" x2="26" y2="16" stroke="#D4A437" strokeWidth="1.2" />
          <line x1="20" y1="10" x2="32" y2="10" stroke="#D4A437" strokeWidth="1.2" />
          <path d="M20 10L18 14H22L20 10Z" fill="#D4A437" />
          <path d="M32 10L30 14H34L32 10Z" fill="#D4A437" />
          <text x="14" y="35" fill="#FFFFFF" fontFamily="Georgia, serif" fontWeight="700" fontSize="21">B</text>
          <text x="26" y="35" fill="#D4A437" fontFamily="Georgia, serif" fontWeight="700" fontSize="21">A</text>
          <path d="M14 39C18 44 27 45 35 40" stroke="#D4A437" strokeWidth="1.5" strokeLinecap="round" />
          <text x="56" y="26" fill="#061D3A" fontFamily="Georgia, serif" fontWeight="700" fontSize="22" letterSpacing="1.8">BATRA</text>
          <text x="56" y="41" fill="#D4A437" fontFamily="Georgia, serif" fontWeight="600" fontSize="13.5" letterSpacing="1.6">ASSOCIATES</text>
          <line x1="56" y1="46" x2="128" y2="46" stroke="#D4A437" strokeWidth="0.9" />
          <circle cx="134" cy="46" r="1.8" fill="#D4A437" />
          <line x1="140" y1="46" x2="210" y2="46" stroke="#D4A437" strokeWidth="0.9" />
        </svg>
      ),
    },
    {
      name: 'ignitic ideas',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 200 52" className="h-9 w-auto max-w-full" fill="none">
          <path
            d="M22 6C16 9 13 15 16 21C11 19 8 15 9 10C5 15 6 23 12 27C8 27 5 25 4 22C5 28 10 32 17 32C13 35 11 40 13 46C16 41 21 38 27 37C33 35 36 28 33 22C36 20 39 18 40 15C36 16 33 15 31 12C29 8 26 5 22 6Z"
            fill="#EA580C"
          />
          <path
            d="M20 14C17 18 18 24 23 27C19 29 17 34 18 39C22 35 27 33 30 28C32 23 28 17 20 14Z"
            fill="#F97316"
          />
          <polygon points="48,9 55,9 55,16" fill="#F59E0B" />
          <polygon points="116,9 123,9 123,16" fill="#F59E0B" />
          <path d="M148 5C151 9 151 13 148 16C145 13 145 9 148 5Z" fill="#EA580C" />
          <text x="46" y="40" fill="#1F2937" fontFamily="Inter, system-ui, sans-serif" fontWeight="800" fontSize="31" letterSpacing="-0.5">
            ignitic
          </text>
          <text x="155" y="16" fill="#1F2937" fontFamily="Inter, system-ui, sans-serif" fontWeight="800" fontSize="11">
            ideas
          </text>
        </svg>
      ),
    },
    {
      name: 'AMUL PACKAGING',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 215 50" className="h-9 w-auto max-w-full" fill="none">
          <path d="M22 6L26 17L37 18L28 26L31 38L22 31L13 38L16 26L7 18L18 17L22 6Z" stroke="#2563EB" strokeWidth="2.8" strokeLinejoin="round" fill="none" />
          <path d="M22 6L26 17L18 17Z" fill="#EAB308" />
          <path d="M37 18L28 26L26 17Z" fill="#E11D48" />
          <path d="M7 18L18 17L16 26Z" fill="#16A34A" />
          <text x="46" y="23" fill="#1E3A8A" fontFamily="Inter, system-ui, sans-serif" fontWeight="800" fontSize="17" letterSpacing="1">AMUL</text>
          <text x="46" y="40" fill="#1E3A8A" fontFamily="Inter, system-ui, sans-serif" fontWeight="800" fontSize="16.5" letterSpacing="0.8">PACKAGING</text>
        </svg>
      ),
    },
    {
      name: 'SAP Architects',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 185 52" className="h-9 w-auto max-w-full" fill="none">
          <rect x="14" y="4" width="44" height="36" rx="2" fill="#8C7A65" />
          <text x="36" y="33" textAnchor="middle" fill="#FFFFFF" fontFamily="Inter, system-ui, sans-serif" fontWeight="300" fontSize="18" letterSpacing="1.5">SAP</text>
          <text x="68" y="25" fill="#8C7A65" fontFamily="Inter, system-ui, sans-serif" fontWeight="700" fontSize="16" letterSpacing="1.5">SAP</text>
          <text x="68" y="39" fill="#6B5B4B" fontFamily="Inter, system-ui, sans-serif" fontWeight="500" fontSize="11.5" letterSpacing="2.2">Architects</text>
        </svg>
      ),
    },
    {
      name: 'SERIGEN',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 210 50" className="h-9 w-auto max-w-full" fill="none">
          <path d="M42 18C36 9 18 7 10 15C4 21 9 30 22 33C12 28 11 20 17 16C23 12 35 13 42 18Z" fill="#2997D5" />
          <path d="M8 32C14 41 32 43 40 35C46 29 41 20 28 17C38 22 39 30 33 34C27 38 15 37 8 32Z" fill="#233746" />
          <text x="52" y="33" fill="#233746" fontFamily="Inter, system-ui, sans-serif" fontWeight="600" fontSize="23" letterSpacing="2.2">SERIGEN</text>
        </svg>
      ),
    },
    {
      name: 'SUPERFLEET MOBILITY',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 230 52" className="h-9 w-auto max-w-full" fill="none">
          <polygon points="10,4 58,4 50,48 2,48" fill="#009E0F" />
          <path d="M15 33A13 13 0 1 1 36 17" stroke="#FFFFFF" strokeWidth="2.8" strokeDasharray="4 1.5" strokeLinecap="round" />
          <line x1="26" y1="26" x2="18" y2="20" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="26" cy="26" r="2.2" fill="#FFFFFF" />
          <path d="M27 25H44L42 30H31L30 33H41L38 43H20L22 38H33L34 35H23L27 25Z" fill="#FFFFFF" />
          <text x="65" y="24" fill="#009E0F" fontFamily="Inter, system-ui, sans-serif" fontWeight="900" fontStyle="italic" fontSize="19" letterSpacing="0.6">SUPERFLEET</text>
          <text x="62" y="43" fill="#0066B3" fontFamily="Inter, system-ui, sans-serif" fontWeight="900" fontStyle="italic" fontSize="18" letterSpacing="0.8">MOBILITY</text>
          <line x1="176" y1="39" x2="222" y2="39" stroke="#0066B3" strokeWidth="1.6" />
          <line x1="174" y1="42.5" x2="220" y2="42.5" stroke="#0066B3" strokeWidth="1.6" />
        </svg>
      ),
    },
    {
      name: 'teleGlobal - Elevating business to cloud',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 225 54" className="h-9 w-auto max-w-full" fill="none">
          <circle cx="26" cy="27" r="21" stroke="#0B3B8C" strokeWidth="2" strokeDasharray="34 8" />
          <circle cx="26" cy="27" r="17.5" stroke="#1D70B8" strokeWidth="1.6" strokeDasharray="26 7" />
          <path d="M17 27C15 27 13.5 25.5 13.5 23.5C13.5 21.8 14.7 20.3 16.3 20C17 17.2 19.6 15 22.8 15C26.2 15 29 17.5 29.4 20.8C31.2 21.1 32.5 22.6 32.5 24.5C32.5 26.5 30.9 28 29 28" stroke="#111111" strokeWidth="1.2" fill="none" />
          <circle cx="22" cy="30" r="4.8" stroke="#1D70B8" strokeWidth="1.6" />
          <circle cx="28" cy="30" r="4.8" stroke="#16A34A" strokeWidth="1.6" />
          <line x1="14" y1="38" x2="38" y2="38" stroke="#111111" strokeWidth="1.1" />
          <rect x="24.5" y="36.5" width="3" height="3" fill="#FFFFFF" stroke="#111111" strokeWidth="1" />
          <text x="53" y="29" fontFamily="Inter, system-ui, sans-serif" fontWeight="600" fontSize="23.5" letterSpacing="0.2">
            <tspan fill="#000000">tele</tspan>
            <tspan fill="#0B72B9" fontWeight="800">G</tspan>
            <tspan fill="#000000">lobal</tspan>
          </text>
          <text x="54" y="42" fontFamily="Georgia, serif" fontWeight="600" fontSize="8.8" letterSpacing="0.5">
            <tspan fill="#111111">Elevating business to </tspan>
            <tspan fill="#0B72B9">cloud</tspan>
          </text>
        </svg>
      ),
    },
    {
      name: 'Canadian Kitchen Flue Cleaners Inc.',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 245 54" className="h-9 w-auto max-w-full" fill="none">
          <path d="M10 15L24 11V28L10 34V15Z" fill="#1E3A8A" opacity="0.15" />
          <path d="M10 15L23 11M49 11L62 15M10 15V34M62 15V34" stroke="#1E3A8A" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="28" y="8" width="16" height="17" rx="1" fill="#F59E0B" stroke="#1E3A8A" strokeWidth="1.6" />
          <polygon points="39,8 44,8 44,25 34,25" fill="#1E3A8A" />
          <polygon points="28,25 44,25 60,34 12,34" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="1.6" />
          <rect x="11" y="34" width="50" height="6" rx="1" fill="#F59E0B" stroke="#1E3A8A" strokeWidth="1.5" />
          <polygon points="15,40 57,40 52,44 20,44" fill="#1E3A8A" />
          <circle cx="32" cy="37" r="1" fill="#1E3A8A" />
          <circle cx="36" cy="37" r="1" fill="#1E3A8A" />
          <circle cx="40" cy="37" r="1" fill="#1E3A8A" />
          <text x="70" y="21" fill="#F59E0B" fontFamily="Georgia, serif" fontWeight="700" fontSize="14.5">Canadian Kitchen</text>
          <text x="70" y="35" fill="#F59E0B" fontFamily="Georgia, serif" fontWeight="700" fontSize="14">Flue Cleaners Inc.</text>
          <line x1="70" y1="39" x2="238" y2="39" stroke="#1E3A8A" strokeWidth="0.8" />
          <text x="70" y="48" fill="#1E3A8A" fontFamily="Georgia, serif" fontWeight="600" fontSize="8.5">Believe In Magnificent Quality</text>
        </svg>
      ),
    },
    {
      name: 'Marketing Mantra',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 215 54" className="h-9 w-auto max-w-full" fill="none">
          <path d="M8 46L22 18L33 34L44 13L50 28L62 5" stroke="#EF232A" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <polygon points="64,2 55,6 65,11" fill="#EF232A" />
          <text x="56" y="30" fill="#1F2937" fontFamily="Inter, system-ui, sans-serif" fontWeight="700" fontSize="19.5" letterSpacing="1">ARKETING</text>
          <line x1="74" y1="35" x2="196" y2="35" stroke="#1F2937" strokeWidth="2" />
          <text x="76" y="49" fill="#1F2937" fontFamily="Georgia, serif" fontWeight="700" fontSize="18.5" letterSpacing="2">mantra</text>
        </svg>
      ),
    },
    {
      name: 'GForce Solutions',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 200 50" className="h-9 w-auto max-w-full" fill="none">
          <path d="M45 16C40 9 28 8 21 15C14 22 14 34 22 40C27 43 34 43 39 40" stroke="#0A2E65" strokeWidth="7" strokeLinecap="round" />
          <path d="M31 26H48V42H41V32H31V26Z" fill="#FACC15" />
          <path d="M23 42C30 45 39 43 44 36" stroke="#FACC15" strokeWidth="4" strokeLinecap="round" />
          <text x="56" y="39" fill="#0A2E65" fontFamily="Inter, system-ui, sans-serif" fontWeight="800" fontSize="29" letterSpacing="0.4">Force</text>
        </svg>
      ),
    },
    {
      name: 'CANDORR - Make In India',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 230 54" className="h-9 w-auto max-w-full" fill="none">
          <path d="M8 29C12 23 22 22 30 22L38 17C43 16 47 19 48 24C48 28 45 31 42 32L44 40H39L37 33H24L22 40H17L19 31C14 31 10 33 8 36V29Z" fill="#374151" />
          <text x="15" y="29" fill="#FFFFFF" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="4.8">MAKE IN INDIA</text>
          <circle cx="152" cy="12" r="8" fill="#3B1E6D" />
          <circle cx="162" cy="12" r="8" fill="#EF232A" />
          <text x="58" y="32" fontFamily="Inter, system-ui, sans-serif" fontWeight="800" fontSize="17" letterSpacing="2.2">
            <tspan fill="#111111">CAND</tspan>
            <tspan fill="#EF232A">O</tspan>
            <tspan fill="#111111">RR</tspan>
          </text>
          <rect x="42" y="38" width="166" height="12" rx="3" stroke="#3B1E6D" strokeWidth="1" fill="#FFFFFF" />
          <text x="125" y="46.5" textAnchor="middle" fill="#3B1E6D" fontFamily="Inter, sans-serif" fontWeight="600" fontSize="7.2">Quality Products, In-Time Service</text>
        </svg>
      ),
    },
    {
      name: 'Sanovaskale - Scalable Innovations And Technologies',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 235 52" className="h-9 w-auto max-w-full" fill="none">
          <circle cx="24" cy="26" r="18" stroke="#FF6B4A" strokeWidth="3.5" strokeDasharray="46 9" />
          <path d="M19 16C14 19 16 25 24 26C32 27 34 33 29 36" stroke="#FF6B4A" strokeWidth="3.5" strokeLinecap="round" />
          <text x="50" y="31" fill="#141259" fontFamily="Inter, system-ui, sans-serif" fontWeight="800" fontSize="22" letterSpacing="0.3">Sanovaskale</text>
          <text x="51" y="42" fill="#141259" fontFamily="Inter, system-ui, sans-serif" fontWeight="700" fontSize="6.8">Scalable Innovations And Technologies</text>
          <path d="M168 36C180 46 202 46 216 37" stroke="#141259" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      name: 'oasis Financial Services',
      darkBg: false,
      logo: (
        <svg viewBox="0 0 220 54" className="h-9 w-auto max-w-full" fill="none">
          <path d="M8 28A20 20 0 1 1 48 28" stroke="#004E82" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="28" cy="15" r="5.5" fill="#4C9A38" />
          <text x="28" y="18" textAnchor="middle" fill="#FFFFFF" fontFamily="Inter, sans-serif" fontWeight="700" fontSize="8">₹</text>
          <path d="M27 29C25 23 19 20 15 21C15 26 20 29 27 29Z" fill="#4C9A38" />
          <path d="M29 29C31 23 37 20 41 21C41 26 36 29 29 29Z" fill="#4C9A38" />
          <path d="M9 34C18 30 28 38 46 34C46 41 36 45 26 43C16 41 10 38 9 34Z" fill="#004E82" />
          <path d="M14 43C22 41 32 46 42 44C36 49 22 49 14 43Z" fill="#004E82" />
          <text x="58" y="33" fill="#004E82" fontFamily="Inter, system-ui, sans-serif" fontWeight="600" fontSize="28" letterSpacing="1">oasis</text>
          <text x="60" y="46" fill="#004E82" fontFamily="Inter, system-ui, sans-serif" fontWeight="500" fontSize="11" letterSpacing="1.6">Financial Services</text>
        </svg>
      ),
    },
  ];

  return (
    <div className="px-4 py-3.5 rounded-xl bg-[#F8F9FA] border border-[#E5E7EB] mt-2">
      <div className="grid grid-cols-4 gap-2.5">
        {partners.map((partner) => (
          <div
            key={partner.name}
            title={partner.name}
            className={`px-3 py-2 rounded-lg border shadow-[0_1px_2px_rgba(17,17,17,0.03)] flex items-center justify-center h-[52px] ${
              partner.darkBg ? 'bg-[#111111] border-[#1F2937]' : 'bg-white border-[#E5E7EB]'
            }`}
          >
            {partner.logo}
          </div>
        ))}
      </div>
    </div>
  );
};
