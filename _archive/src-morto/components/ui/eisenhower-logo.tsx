import React from 'react';

export const EisenhowerLogo = ({ className }: { className?: string }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 800 200"
      className={className}
    >
      <defs>
        <style>
          {`
            @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400&display=swap');
            
            .esw-container {
              font-family: 'Montserrat', sans-serif;
              font-size: 60px;
              font-weight: 300;
              fill: #ffffff;
              cursor: pointer;
            }

            .esw-letter {
              transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
            }

            /* Default 2x5 grid - centered better */
            .esw-l1 { transform: translate(300px, 70px); }
            .esw-l2 { transform: translate(350px, 70px); }
            .esw-l3 { transform: translate(400px, 70px); }
            .esw-l4 { transform: translate(450px, 70px); }
            .esw-l5 { transform: translate(500px, 70px); }
            
            .esw-l6 { transform: translate(300px, 130px); }
            .esw-l7 { transform: translate(350px, 130px); }
            .esw-l8 { transform: translate(400px, 130px); }
            .esw-l9 { transform: translate(450px, 130px); }
            .esw-l10 { transform: translate(500px, 130px); }

            /* Hover 1x10 row */
            .esw-container:hover .esw-l1 { transform: translate(76px, 100px); }
            .esw-container:hover .esw-l2 { transform: translate(148px, 100px); }
            .esw-container:hover .esw-l3 { transform: translate(220px, 100px); }
            .esw-container:hover .esw-l4 { transform: translate(292px, 100px); }
            .esw-container:hover .esw-l5 { transform: translate(364px, 100px); }
            .esw-container:hover .esw-l6 { transform: translate(436px, 100px); }
            .esw-container:hover .esw-l7 { transform: translate(508px, 100px); }
            .esw-container:hover .esw-l8 { transform: translate(580px, 100px); }
            .esw-container:hover .esw-l9 { transform: translate(652px, 100px); }
            .esw-container:hover .esw-l10 { transform: translate(724px, 100px); }
            
            .esw-container text {
              text-anchor: middle;
              dominant-baseline: central;
            }
          `}
        </style>
      </defs>

      <g className="esw-container">
        <rect width="100%" height="100%" fill="transparent" />
        <text className="esw-letter esw-l1">E</text>
        <text className="esw-letter esw-l2">I</text>
        <text className="esw-letter esw-l3">S</text>
        <text className="esw-letter esw-l4">E</text>
        <text className="esw-letter esw-l5">N</text>
        <text className="esw-letter esw-l6">H</text>
        <text className="esw-letter esw-l7">O</text>
        <text className="esw-letter esw-l8">W</text>
        <text className="esw-letter esw-l9">E</text>
        <text className="esw-letter esw-l10">R</text>
      </g>
    </svg>
  );
};
