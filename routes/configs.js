const express = require('express');
const router = express.Router();

const mockConfigs = [
    {
        "id": "system|up|boolean",
        "service": "SYSTEM",
        "value": "true"
    },
    {
        "id": "service|payin|init|boolean",
        "service": "SYSTEM",
        "value": "true"
    },
    {
        "id": "service|payout|init|boolean",
        "service": "SYSTEM",
        "value": "true"
    },
    {
        "id": "BANK_ROUTES",
        "service": "SMS-SERVICE",
        "value": "bom|MAHABK|https://api.qrbonpay.com,bob||"
    },
    {
        "id": "SUPPORTED_MOBILES",
        "service": "SMS-SERVICE",
        "value": "8983850755,8010043598,8888382948"
    },
    {
        "id": "SMS|FORWARDER",
        "service": "SMS-SERVICE",
        "value": "https://api.qrbonpay.com/api/v1/upi/sms/forward"
    },
    {
        "id": "service|csv|header|hashmap",
        "service": "upi-api-connector-uploader",
        "value": "accName|2,bankName|1,amount|3,utr|4"
    },
    {
        "id": "REACT_APP_INDIANBANKS",
        "service": "upi-web-config",
        "value": "[{\"value\":\"api\",\"label\":\"API\"},{\"value\":\"sbi\",\"label\":\"State Bank of India\"},{\"value\":\"cbi\",\"label\":\"Central Bank of India\"},{\"value\":\"iob\",\"label\":\"Indian Overseas Bank\"},{\"value\":\"psb\",\"label\":\"Punjab and Sind Bank\"},{\"value\":\"pnb\",\"label\":\"Punjab National Bank\"},{\"value\":\"ybl\",\"label\":\"Yes Bank\"},{\"value\":\"idfc\",\"label\":\"IDFC First Bank\"},{\"value\":\"bob\",\"label\":\"Bank of Baroda\"},{\"value\":\"uco\",\"label\":\"UCO bank\"},{\"value\":\"idbi\",\"label\":\"IDBI bank\"},{\"value\":\"kbl\",\"label\":\"Karnataka Bank\"},{\"value\":\"ssfb\",\"label\":\"Suryoday Small Finance Bank\"},{\"value\":\"cb\",\"label\":\"Canara Bank\"},{\"value\":\"bom\",\"label\":\"Bank of Maharashtra\"}, {\"value\":\"jana\",\"label\":\"Jana small finance bank\"}, {\"value\":\"ind\",\"label\":\"INDUSIND BANK\"}, {\"value\":\"idib\",\"label\":\"Indian Bank\"}, {\"value\":\"tmb\",\"label\":\"Tamilnadu Mercantile\"}, {\"value\":\"ubin\",\"label\":\"UNION BANK\"}, {\"value\":\"icici\",\"label\":\"ICICI BANK\"}, {\"value\":\"cubcorp\",\"label\":\"City Union Bank CORP\"}, {\"value\":\"cub\",\"label\":\"City Union Bank\"}, {\"value\":\"union\",\"label\":\"Union Bank\"},  {\"value\":\"fed\",\"label\":\"Federal Bank\"}, {\"value\":\"bharat\",\"label\":\"Bharat Co-op Bank\"}, {\"value\":\"jnkb\",\"label\":\"Jammu and Kashmir Bank\"}, {\"value\":\"sib\",\"label\":\"South Indian Bank\"}, {\"value\":\"ujjivan\",\"label\":\"Ujjivan Small Finance Bank\"}, {\"value\":\"gpay\",\"label\":\"Google Pay\"},{\"value\":\"google\",\"label\":\"Google 4 Biz\"}]"
    },
    {
        "id": "REACT_APP_REQUEST_TIMMER_LIMIT",
        "service": "upi-web-config",
        "value": "60"
    },
    {
        "id": "REACT_APP_START_TIMMER_LIMIT",
        "service": "upi-web-config",
        "value": "600"
    },
    {
        "id": "system|instance-code",
        "service": "SYSTEM",
        "value": "Q"
    },
    {
        "id": "payout|manual|processing|max-wait-time-in-sec",
        "service": "upi-payout-service",
        "value": "300"
    },
    {
        "id": "payout|manual|hold-time-in-secs",
        "service": "upi-payout-service",
        "value": "43200"
    },
    {
        "id": "payout|balance-check|enabled",
        "service": "upi-payout-service",
        "value": "true"
    },
    {
        "id": "payout|balance-check|fail",
        "service": "upi-payout-service",
        "value": "false"
    },
    {
        "id": "SMS|BANK_ROUTES",
        "service": "SMS-SERVICE",
        "value": "bom|MAHABK|http://upi-bom-utility:50007,psb|PSBANK|http://upi-psb-utility:50011,sbi|SBIUPI|http://upi-sbi-utility:50002"
    },
    {
        "id": "SMS|SUPPORTED_MOBILES",
        "service": "SMS-SERVICE",
        "value": "8983850755,8010043598,8888382948,7972681268,9501759448,9876919502,9041978240,9041386097,9167585067,8928195570,9253338727,9890002543,7876678765,9136264550,9773878180,9999999999,9136264558,7877676767,7877676709,7474385874,8876555444"
    },
    {
        "id": "TEST|SERVICE",
        "service": "TEST-SERVICE",
        "value": "TEST-DATA"
    },
    {
        "id": "DEEPAK|TEST",
        "service": "TEST-SERVICE",
        "value": "FALSE"
    },
    {
        "id": "REACT_APP_IS_ALLOW_TAKE_LOCATION_IP",
        "service": "upi-web-config",
        "value": "true"
    },
    {
        "id": "REACT_APP_CUREENT_VERSION",
        "service": "upi-web-config",
        "value": "3.3.3"
    },
    {
        "id": "payout|bulk|max-request-count",
        "service": "upi-payout-service",
        "value": "5"
    },
    {
        "id": "payout|bulk|max-file-value",
        "service": "upi-payout-service",
        "value": "5000"
    },
    {
        "id": "payout|bulk|min-file-value",
        "service": "upi-payout-service",
        "value": "1000"
    },
    {
        "id": "payout|bulk|processing|max-wait-time-in-sec",
        "service": "upi-payout-service",
        "value": "3600"
    },
    {
        "id": "payout|bulk|processing|display-acc",
        "service": "upi-payout-service",
        "value": "NONE"
    },
    {
        "id": "REACT_APP_MIDLIST_TO_SKIP_PAYMENT_PAGE_SHOW",
        "service": "upi-web-config",
        "value": "E0FC3F8E62DF4D28AA795922843CED1B1,1VD11B3NWYGFHA02ZC22NZVYUDH649LG"
    },
    {
        "id": "REACT_APP_DISCOUNT_PRICE_LABEL",
        "service": "upi-web-config",
        "value": "Your Discounted Price is"
    },
    {
        "id": "service|config|payin|priority-map",
        "service": "upi-account-manager",
        "value": "A5B84E6801DF45B4BB029408273187E2|APEX:PRIME:HO"
    },
    {
        "id": "service|config|auth|api-user|multi-tokens|allowed",
        "service": "upi-auth-service",
        "value": "false"
    },
    {
        "id": "REACT_APP_QRBONPAY_MER_PORTAL_CUREENT_VERSION",
        "service": "upi-web-config",
        "value": "1.0.5"
    },
    {
        "id": "payout|manual|ignore-minimum",
        "service": "upi-payout-service",
        "value": "WIZPAY"
    },
    {
        "id": "REACT_APP_DEFAULT_MAX_COUNT",
        "service": "upi-web-config",
        "value": "1001"
    },
    {
        "id": "REACT_APP_DEFAULT_MAX_LIMIT",
        "service": "upi-web-config",
        "value": "1000000"
    },
    {
        "id": "REACT_APP_DEFAULT_MIN_TICKET_SIZE",
        "service": "upi-web-config",
        "value": "100"
    },
    {
        "id": "REACT_APP_DEFAULT_MAX_TICKET_SIZE",
        "service": "upi-web-config",
        "value": "50000"
    },
    {
        "id": "REACT_APP_DEFAULT_AVG_TICKET_SIZE",
        "service": "upi-web-config",
        "value": "1000"
    },
    {
        "id": "payout|manual|pick-newer-after",
        "service": "upi-payout-service",
        "value": "2"
    },
    {
        "id": "payout|manual|ignore-minimum|count",
        "service": "upi-payout-service",
        "value": "1"
    },
    {
        "id": "payout|manual|block-for",
        "service": "upi-payout-service",
        "value": "1800"
    },
    {
        "id": "payout|manual|rejection-allowed",
        "service": "upi-payout-service",
        "value": "5"
    },
    {
        "id": "REACT_APP_MIDLIST_TO_SKIP_PAYMENT_PAGE_MERCHANT_NAME",
        "service": "upi-web-config",
        "value": "F8A7129315AE4E17B025E01AB9B63526,E0FC3F8E62DF4D28AA795922843CED1BC"
    },
    {
        "id": "service|config|payin|routing|vpa|blacklist",
        "service": "upi-account-manager",
        "value": "test,gpay-11265856218@okbizaxis,Gpay-11265670094@okbizaxis,gpay-12190136628@okbizaxis,gpay-11265843007@okbizaxis,Gpay-11265856218@okbizaxis,gpay-11257584894@okbizaxis,8758856968@okbizaxis,11255239293@okbizaxis,11255239296@okbizaxis,11255239297@okbizaxis,7359648190@okbizaxis,12190017494@okbizaxis,12190017555@okbizaxis,9834410468@okbizaxis,8347579908@okbizaxis,gpay-11252885111@okbizaxis,8866537454@okbizaxis,7698791258@okbizaxis,gpay-11252885114@okbizaxis,gpay-11255239296@okbizaxis,8347053688@okbizaxis,qr917419621041-0120@unionbankofindia,gpay-11256613654@okbizaxis"
    },
    {
        "id": "service|config|payin|payment-page|url",
        "service": "upi-payin-service",
        "value": "DEFAULT|https://pg.intellimate.xyz"
    },
    {
        "id": "service|config|bulk|csv|indexes|ssfb",
        "service": "upi-api-connector-uploader",
        "value": "utr:2,amount:5,date:1,credit:3"
    },
    {
        "id": "service|config|bulk|csv|header|ssfb",
        "service": "upi-api-connector-uploader",
        "value": ",Date ,Description,Debit/Credit,,Amount,Closing Balance"
    },
    {
        "id": "service|config|bulk|csv|utr-regex|ssfb",
        "service": "upi-api-connector-uploader",
        "value": "^UPI\\\\/[^\\\\/]*\\\\/([0-9]{12})\\\\/"
    },
    {
        "id": "service|config|bulk|csv|credit-regex|ssfb",
        "service": "upi-api-connector-uploader",
        "value": "(Cr)"
    },
    {
        "id": "service|config|bulk|csv|indexes|jnkb",
        "service": "upi-api-connector-uploader",
        "value": "utr:10,amount:15,date:3,credit:12"
    },
    {
        "id": "service|config|bulk|csv|header|jnkb",
        "service": "upi-api-connector-uploader",
        "value": ",,,Value Date,,Transaction Date,,Cheque No,,,Transaction Remarks,,Withdrawal(INR),,,Deposit(INR),,Account Balance(INR),,,,Transaction Ref No,,"
    },
    {
        "id": "service|config|bulk|csv|utr-regex|jnkb",
        "service": "upi-api-connector-uploader",
        "value": "^UPI\\\\/[^\\\\/]*\\\\/([0-9]{12})\\\\/"
    },
    {
        "id": "service|config|bulk|csv|credit-regex|jnkb",
        "service": "upi-api-connector-uploader",
        "value": "^(0.0)"
    },
    {
        "id": "service|config|bulk|save-entry|jnkb",
        "service": "upi-api-connector-uploader",
        "value": "false"
    },
    {
        "id": "service|config|bulk|csv|indexes|kbl",
        "service": "upi-api-connector-uploader",
        "value": "utr:5,amount:13,date:2,credit:13"
    },
    {
        "id": "service|config|bulk|csv|header|kbl",
        "service": "upi-api-connector-uploader",
        "value": ",,Date,,,Description,,,,Cheque No,,Debit,,Credit,,,Balance (INR),,,"
    },
    {
        "id": "service|config|bulk|save-entry|kbl",
        "service": "upi-api-connector-uploader",
        "value": "false"
    },
    {
        "id": "service|config|bulk|csv|utr-regex|kbl",
        "service": "upi-api-connector-uploader",
        "value": "^UPI:([0-9]{12}):"
    },
    {
        "id": "service|config|bulk|csv|credit-regex|kbl",
        "service": "upi-api-connector-uploader",
        "value": "^([0-9,.]+)$"
    },
    {
        "id": "service|config|bank-code",
        "service": "upi-api-connector-uploader",
        "value": "ujjivan,sib,icici,jnkb,gpay,bharat,fed,ssfb,cbi,jana,union,rbl,kb,canara,cub,idfc,kbl"
    },
    {
        "id": "service|config|payin|decimal-flow|max-discount",
        "service": "upi-payin-service",
        "value": "DEFAULT:100,MID1:200"
    },
    {
        "id": "system|payin|decimal-flow|auto-capture|validity",
        "service": "SYSTEM",
        "value": "120"
    },
    {
        "id": "service|config|bulk|csv|utr-regex|idbi",
        "service": "upi-api-connector-uploader",
        "value": "\\\\/([0-9]{12})\\\\/"
    },
    {
        "id": "service|config|bulk|csv|indexes|idbi",
        "service": "upi-api-connector-uploader",
        "value": "utr:5,amount:9,date:3,credit:7"
    },
    {
        "id": "service|config|bulk|csv|header|idbi",
        "service": "upi-api-connector-uploader",
        "value": ",,Srl,Txn Date,Value Date,Description,Cheque No,CR/DR,CCY,Amount (INR),Balance (INR),,,"
    },
    {
        "id": "service|config|bulk|csv|credit-regex|idbi",
        "service": "upi-api-connector-uploader",
        "value": "(Cr.)"
    },
    {
        "id": "acddd",
        "service": "upi-web-config",
        "value": "asasaa"
    },
    {
        "id": "service|config|payin|routing|vpa|blacklist|distributor-map",
        "service": "upi-account-manager",
        "value": "9601935407@okbizaxis:hitman@wizpay:COMPANY"
    },
    {
        "id": "service|config|payout|connector|ruaanya|encrypted",
        "service": "ruaanya-out-connector",
        "value": "false"
    },
    {
        "id": "RUN_WITH_NEW_VPA_FILTER_METHOD",
        "service": "upi-web-config",
        "value": "false"
    },
    {
        "id": "IS_SHOW_COMBILE_MIS",
        "service": "upi-web-config",
        "value": "true"
    },
    {
        "id": "SHOW_MERCHANT_DETAILS_AT_FORWARD_PAGE",
        "service": "upi-web-config",
        "value": "<div\n        style={{\n          padding: \"20px\",\n          textAlign: \"center\",\n          fontFamily: \"Arial\",\n          fontSize: \"18px\",\n        }}\n      >\n        <h2>Redirecting to partner...</h2>\n       \n      </div>"
    },
    {
        "id": "SHOW_MERCHANT_DETAILS_AT_FORWARD_PAGE_TIME",
        "service": "upi-web-config",
        "value": "7"
    },
    {
        "id": "EXPORT_DATA_LIST_PER_PAGE",
        "service": "upi-web-config",
        "value": "100000"
    },
    {
        "id": "service|config|payin|routing|merchant-distributor|priority",
        "service": "upi-account-manager",
        "value": "E54746A4A87742B6B230A81624317493|COMPANY_136:[787878777],CD4728139F1742FF9E258F66CCA0C329|COMPANY_136:[78787878]"
    },
    {
        "id": "SKIP_CUSTOMER_ID",
        "service": "upi-web-config",
        "value": "false"
    },
    {
        "id": "service|config|payin|routing|merchant-distributor|blacklist",
        "service": "upi-account-manager",
        "value": "9E9341E2EE474B6E8617034B046FE0F8|WIZPAY:[COMPANY],AE346196E25F4A4D8D8500B718033C69|COMPANY_137:[787878782]"
    },
    {
        "id": "service|config|payin|routing|merchant-distributor|binding",
        "service": "upi-account-manager",
        "value": "9E9341E2EE474B6E8617034B046FE0F8|COMPANY_137:[WIZPAY]"
    },
    {
        "id": "IS_USER_CAN_DELETE_MERCHANT",
        "service": "upi-web-config",
        "value": "false"
    },
    {
        "id": "service|config|payin|routing|vpa|blacklist|bankerid",
        "service": "upi-account-manager",
        "value": "a,COMPANY_16"
    },
    {
        "id": "payout|manual|skip-start",
        "service": "upi-payout-service",
        "value": "true"
    },
    {
        "id": "service|config|payin|routing|vpa|blacklist|distributor-history",
        "service": "upi-account-manage",
        "value": "{\n  \"D2\": [\"xyz@upi\"]\n}"
    },
    {
        "id": "service|config|payin|routing|vpa|blacklist|distributor_history",
        "service": "upi-account-manager",
        "value": "{\"D2\":[\"xyz@upi\"],\"COMPANY\":[\"8347053688@okbizaxis\"]}"
    },
    {
        "id": "service|reporting|mis|txn-split",
        "service": "upi-reporting-service",
        "value": "100000"
    },
    {
        "id": "AGENTPAY_URL",
        "service": "upi-web-config",
        "value": "DEFAULT$https://agentpay.leopay.live,NETL$https://agentpay.netl.com,MEX$https://agent.texmex.org,FINOVEX$https://agent.FINOVEX.org"
    },
    {
        "id": "INTERGRATION_KIT_URL",
        "service": "upi-web-config",
        "value": "DEFAULT$https://agentpay.leopay.live,NETL$https://agentpay.netl.com,MEX$https://agent.texmex.org,FINOVEX$https://agent.FINOVEX.org"
    },
    {
        "id": "service|config|payin|default-account-limit",
        "service": "upi-account-manager",
        "value": "min|521,max|100012,avg|50003,count|1000"
    },
    {
        "id": "service|config|auth|check-url",
        "service": "upi-auth-service",
        "value": "false"
    },
    {
        "id": "service|config|supplier|settlement|rand",
        "service": "SYSTEM",
        "value": "500"
    },
    {
        "id": "DISTRIBUTOR_ID_FOR_ADD_TO_ACCOUNT",
        "service": "upi-web-config",
        "value": "COMPANY"
    },
    {
        "id": "service|config|payin|routing|priority|ignore-strict-check",
        "service": "upi-account-manager",
        "value": "true"
    },
    {
        "id": "service|config|payin|default-account-limit|active",
        "service": "upi-account-manager",
        "value": "false"
    },
    {
        "id": "service|config|auth|check-location",
        "service": "SYSTEM",
        "value": "false"
    },
    {
        "id": "REACT_APP_PAYOUT_FAILED_REASON",
        "service": "upi-web-config",
        "value": "[\n  { label: \"Incorrect IFSC\", value: \"INCORRECT_IFSC\" },\n  { label: \"Customer Bank down\", value: \"CUSTOMER_BANK_DOWN\" },\n  { label: \"Incorrect Account Number\", value: \"INCORRECT_ACCOUNT_NUMBER\" },\n  { label: \"Invalid UPI ID\", value: \"INVALID_UPI_ID\" },\n  { label: \"Technical Issue\", value: \"TECHNICAL_ISSUE\" },\n  { label: \"Payment Failed\", value: \"PAYMENT_FAILED\" },\n  { label: \"Amount Reversed by Bank\", value: \"AMOUNT_REVERSED_BY_BANK\" },\n  { label: \"Payment Declined\", value: \"PAYMENT_DECLINED\" },\n  { label: \"Bank Server Down\", value: \"BANK_SERVER_DOWN\" },\n  { label: \"Others\", value: \"OTHERS\" }\n]\n"
    },
    {
        "id": "REACT_APP_SESSION_TIMEOUT_MIN",
        "service": "upi-web-config",
        "value": "90"
    },
    {
        "id": "service|config|auth|max-challenge-distance",
        "service": "upi-auth-service",
        "value": "-500"
    },
    {
        "id": "service|config|auth|challenge",
        "service": "upi-auth-service",
        "value": "false"
    },
    {
        "id": "service|config|supplier|limit|update-password",
        "service": "upi-supplier-service",
        "value": "DEFAULT_PASSWORD,741909,20050418"
    },
    {
        "id": "REACT_APP_IS_ALLOW_OTP_CHALLENGE",
        "service": "upi-web-config",
        "value": "false"
    },
    {
        "id": "payout|manual|pending|max-txn-allowed",
        "service": "upi-payout-service",
        "value": "5"
    },
    {
        "id": "PASS_STAR",
        "service": "upi-web-config",
        "value": "COMPANY"
    },
    {
        "id": "REACT_APP_REMOVE_PAYIN",
        "service": "upi-web-config",
        "value": "false"
    },
    {
        "id": "REACT_APP_REMOVE_PAYOUT",
        "service": "upi-web-config",
        "value": "false"
    },
    {
        "id": "system|logo",
        "service": "upi-web-config",
        "value": "not in use "
    },
    {
        "id": "system|admin|title",
        "service": "upi-web-config",
        "value": "P2M QA Admin Portal"
    },
    {
        "id": "system|logo|leopay",
        "service": "upi-web-config",
        "value": "not in use"
    },
    {
        "id": "system|logo|paytom",
        "service": "upi-web-config",
        "value": "not in use"
    },
    {
        "id": "system|admin|title|LEOPAY",
        "service": "upi-web-config",
        "value": "not in use"
    },
    {
        "id": "system|admin|title|PAYTOM",
        "service": "upi-web-config ",
        "value": "not in use"
    },
    {
        "id": "system|downloadkit",
        "service": "upi-web-config ",
        "value": "https://img.privatedatastore.xyz/Deposit_Withdrawal_API_Doc.zip"
    },
    {
        "id": "system|logo|loginpage",
        "service": "upi-web-config",
        "value": "https://img.privatedatastore.xyz/ScorePay_Option1_Logo.png"
    },
    {
        "id": "system|logo|dashbord",
        "service": "upi-web-config",
        "value": "https://img.privatedatastore.xyz/ScorePay_Option1_LogoAlone.png"
    },
    {
        "id": "merchant|logo|loginpage",
        "service": "upi-web-config",
        "value": "https://img.privatedatastore.xyz/ScorePay_Option1_Logo.png"
    },
    {
        "id": "merchant|logo|dashbord",
        "service": "upi-web-config",
        "value": "https://img.privatedatastore.xyz/ScorePay_Option1_LogoAlone.png"
    },
    {
        "id": "merchant|admin|title",
        "service": "upi-web-config",
        "value": "P2M QA Merchant Portal"
    },
    {
        "id": "admin|env|all_variables",
        "service": "upi-web-config",
        "value": "{\n \"REACT_APP_PRIMARY_COLOR\": \"#367f37\",\n  \"REACT_APP_DANGER_COLOR\": \"#bf4b43\",\n  \"REACT_APP_NAV_COLOR\": \"#367f37\",\n  \"REACT_APP_NAV_TEXT_COLOR\": \"#FFF\",\n  \"REACT_APP_NAV_MENU_ACTIVE_COLOR\": \"#000\",\n  \"REACT_APP_NAVBAR_BORDER_COLOR\": \"#fff\",\n  \"REACT_APP_BUTTON_COLOR\": \"#2c572c\",\n  \"REACT_APP_BUTTON_HOVER_COLOR\": \"#487f00\",\n  \"REACT_APP_ICON_COLOR\": \"#000\",\n  \"REACT_APP_TITLE\": \"Banqo Admin Portal\",\n  \"REACT_APP_ENV\": \"Banqo\"\n}"
    },
    {
        "id": "merchant|env|all_variables",
        "service": "upi-web-config",
        "value": "{\n  \"REACT_APP_PRIMARY_COLOR\": \"#416F50\",\n  \"REACT_APP_DANGER_COLOR\": \"#bf4b43\",\n  \"REACT_APP_NAV_COLOR\": \"#FFB81C\",\n  \"REACT_APP_NAV_TEXT_COLOR\": \"#416F50\",\n  \"REACT_APP_NAV_MENU_ACTIVE_COLOR\": \"#FFF\",\n  \"REACT_APP_NAV_MENU_ICON_COLOR\": \"#416F50\",\n  \"REACT_APP_NAVBAR_BORDER_COLOR\": \"#d8cbcb\",\n  \"REACT_APP_BUTTON_COLOR\": \"#75b91d\",\n  \"REACT_APP_BUTTON_HOVER_COLOR\": \"#487f00\",\n  \"REACT_APP_ICON_COLOR\": \"#416F50\",\n  \"REACT_APP_TITLE\": \"Paytom Admin Porta111l\",\n  \"REACT_APP_ENV\": \"paytom\"\n}"
    },
    {
        "id": "service|web|payment|show_msg",
        "service": "upi-web-config",
        "value": "false, Please wait 5 minutes before raising a complaint"
    },
    {
        "id": "service|web|payment|geo_loc",
        "service": "upi-web-config",
        "value": "true"
    },
    {
        "id": "service|web|payment|block_txn_msg",
        "service": "upi-web-config",
        "value": "Your transaction has been blocked due to \"Fraud & Risk Check\""
    },
    {
        "id": "system|web|payment|signature",
        "service": "upi-web-config",
        "value": "true"
    },
    {
        "id": "payment|env|all_variables",
        "service": "upi-web-config",
        "value": "{\n  \"VITE_REACT_APP_DEFAULT_PRIMARY_COLOR\": \"#416F50\",\n  \"VITE_REACT_APP_DEFAULT_NAV_COLOR\": \"#FFB81C\",\n  \"VITE_REACT_APP_DEFAULT_BUTTON_COLOR\": \"#416F50\",\n  \"VITE_REACT_APP_DEFAULT_SELECT_OPTION_COLOR\": \"#416F50\",\n  \"VITE_APP_TITLE\": \"UPI Payment Page\"\n}"
    },
    {
        "id": "REACT_APP_SALT",
        "service": "upi-web-config",
        "value": "TEST_SALT"
    },
    {
        "id": "admin|salt",
        "service": "upi-web-config",
        "value": "TEST_SALT"
    },
    {
        "id": "merchant|salt",
        "service": "upi-web-config",
        "value": "not in use"
    },
    {
        "id": "system|admin|amount_to_pay",
        "service": "upi-web-config",
        "value": "10"
    },
    {
        "id": "system|admin|bank_statment_show_only",
        "service": "upi-web-config",
        "value": "deepak@wizpay"
    },
    {
        "id": "storage|limit|time_in_days",
        "service": "upi-web-config",
        "value": "90"
    },
    {
        "id": "REACT_APP_SESSION_TIMEOUT_MIN_MERCHANT",
        "service": "upi-web-config",
        "value": "90"
    },
    {
        "id": "payment|posthog|switch",
        "service": "upi-web-config",
        "value": "false "
    },
    {
        "id": "agent|logo|main_page",
        "service": "upi-web-config",
        "value": "https://img.privatedatastore.xyz/ScorePay_Option1_Logo.png"
    },
    {
        "id": "service|web|payment|allow_utr_edit",
        "service": "upi-web-config",
        "value": "true"
    },
    {
        "id": "service|config|merchant|defaults",
        "service": "upi-web-config",
        "value": "limit|500000,min-payin|1000,max-payin|25000,min-payout|1000,max-payout|100000,payin-mdr|5.5,payout-mdr|3,reserve|0,reserve-duration|0,dt-mdr|2,p2p|true,api|false"
    },
    {
        "id": "service|config|payin|frm|max-score|disallow",
        "service": "upi-payin-service",
        "value": "100"
    },
    {
        "id": "service|config|payin|frm|max-score|ask-geoloc",
        "service": "upi-payin-service",
        "value": "100"
    },
    {
        "id": "service|config|payin|frm|max-score|reduce-amount",
        "service": "upi-payin-service",
        "value": "100"
    },
    {
        "id": "NOC_SR_CRITICAL_PERCENT",
        "service": "upi-web-config",
        "value": "40"
    },
    {
        "id": "NOC_SR_WARNING_PERCENT",
        "service": "upi-web-config",
        "value": "75"
    },
    {
        "id": "NOC_SR_WATCH_DROP_PERCENT",
        "service": "upi-web-config",
        "value": "60"
    },
    {
        "id": "NOC_SR_MIN_TXN",
        "service": "SYSTEM",
        "value": "10"
    },
    {
        "id": "NOC_SR_TREND_HISTORY",
        "service": "upi-web-config",
        "value": "5m:36,15m:20,1h:12,Today:14"
    },
    {
        "id": "NOC_SR_MIN_TXN_COUNT",
        "service": "SYSTEM",
        "value": "10"
    },
    {
        "id": "payout|manual|cooldown|time",
        "service": "upi-web-config",
        "value": "20"
    }
];

// Get all configs
router.get('/api/v1/upi/config/get/all', (req, res) => {
  res.json(mockConfigs);
});

// Get config by service and key
router.get([
  '/api/v1/upi/config/get/:service/:key',
  '/api/v1/upi/config/get/:service'
], (req, res) => {
  const key = req.params.key || req.params.service;
  const config = mockConfigs.find(c => c.id === key);
  if (config) {
    res.json(config);
  } else {
    res.json({ id: key, value: "" });
  }
});

// Update config
router.post([
  '/api/v1/upi/config/update/:service/:key',
  '/api/v1/upi/config/update/:service'
], (req, res) => {
  res.json({ success: true, message: 'Config updated successfully' });
});

module.exports = router;
